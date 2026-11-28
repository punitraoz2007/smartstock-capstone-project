import crypto from 'crypto';
import type { Response } from 'express';
import { Sale } from '../models/Sale.ts';
import { Invoice } from '../models/Invoice.ts';
import { Product } from '../models/Product.ts';
import { Customer } from '../models/Customer.ts';
import { Settings } from '../models/Settings.ts';
import { StockTransaction } from '../models/StockTransaction.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler } from '../middleware/errorHandler.ts';
import {
  asString,
  escapeRegex,
  parseNonNegativeNumber,
  parsePagination,
  parsePositiveInt,
  requireObjectId,
} from '../middleware/validate.ts';

function generateInvoiceNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `INV-${year}-${suffix}`;
}

export const listSales = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Authentication required.', 401);

    const search = asString(req.query.search);
    const paymentMethod = asString(req.query.paymentMethod);
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);

    const filter: Record<string, unknown> = {};

    // Role-based data scoping
    if (req.user.role === 'staff') {
      filter.soldBy = req.user._id;
    } else if (req.user.role === 'customer') {
      const customerDoc = await Customer.findOne({ userId: req.user._id }).lean();
      if (!customerDoc) {
        res.json({
          success: true,
          data: [],
          pagination: { page, limit, total: 0, pages: 1 },
        });
        return;
      }
      filter.customer = customerDoc._id;
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ invoiceNumber: rx }, { customerName: rx }, { customerPhone: rx }];
    }
    if (paymentMethod === 'cash' || paymentMethod === 'upi') {
      filter.paymentMethod = paymentMethod;
    }

    const [sales, total] = await Promise.all([
      Sale.find(filter)
        .populate('customer', 'name phone email gstin')
        .populate('soldBy', 'name role')
        .sort({ saleDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Sale.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: sales,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  }
);

export const getSale = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Authentication required.', 401);
    const id = requireObjectId(req.params.id, 'sale ID');

    const sale = await Sale.findById(id)
      .populate('customer', 'name phone email address gstin')
      .populate('soldBy', 'name role')
      .lean();

    if (!sale) throw new AppError('Sale record not found.', 404);

    if (
      req.user.role === 'staff' &&
      String((sale.soldBy as { _id?: unknown })?._id || sale.soldBy) !==
        String(req.user._id)
    ) {
      throw new AppError('Access denied to another staff member sale.', 403);
    }

    if (req.user.role === 'customer') {
      const customerDoc = await Customer.findOne({ userId: req.user._id }).lean();
      const saleCustomerId = String(
        (sale.customer as { _id?: unknown })?._id || sale.customer || ''
      );
      if (!customerDoc || saleCustomerId !== String(customerDoc._id)) {
        throw new AppError('Access denied to this sale record.', 403);
      }
    }

    res.json({ success: true, data: sale });
  }
);

export const createSale = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Authentication required.', 401);

    // Idempotency guard against duplicate submissions / double stock deduction
    const clientRequestId = asString(req.body?.clientRequestId);
    if (clientRequestId) {
      const existingSale = await Sale.findOne({ clientRequestId }).lean();
      if (existingSale) {
        const existingInvoice = await Invoice.findOne({ sale: existingSale._id }).lean();
        res.status(200).json({
          success: true,
          data: { sale: existingSale, invoice: existingInvoice },
        });
        return;
      }
    }

    const rawItems = req.body?.items;
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      throw new AppError('Cart cannot be empty. Add at least one product.', 400);
    }

    const paymentMethod = asString(req.body?.paymentMethod);
    if (paymentMethod !== 'cash' && paymentMethod !== 'upi') {
      throw new AppError('Payment method must be cash or upi.', 400);
    }

    const paymentReference = asString(req.body?.paymentReference);
    const discount = parseNonNegativeNumber(req.body?.discount ?? 0, 'Discount');

    // Resolve optional customer
    let customerDoc = null;
    if (req.body?.customerId) {
      const customerId = requireObjectId(req.body.customerId, 'customer ID');
      customerDoc = await Customer.findById(customerId).lean();
      if (!customerDoc) throw new AppError('Selected customer not found.', 404);
    }

    const customerName =
      customerDoc?.name || asString(req.body?.customerName) || 'Walk-in Customer';
    const customerPhone =
      customerDoc?.phone || asString(req.body?.customerPhone) || '';

    // Merge duplicate products in the cart
    const quantityByProduct = new Map<string, number>();
    for (const raw of rawItems) {
      const prodId = requireObjectId(raw?.product, 'product ID');
      const qty = parsePositiveInt(raw?.quantity, 'Item quantity');
      quantityByProduct.set(prodId, (quantityByProduct.get(prodId) || 0) + qty);
    }

    // Fetch authoritative product prices & GST rates
    const productIds = Array.from(quantityByProduct.keys());
    const products = await Product.find({ _id: { $in: productIds } });
    if (products.length !== productIds.length) {
      throw new AppError('One or more products in the cart do not exist.', 404);
    }
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    // Atomically deduct stock per product with rollback if any item lacks stock
    const deducted: Array<{
      productId: string;
      quantity: number;
      previousStock: number;
      newStock: number;
    }> = [];

    try {
      for (const [productId, qty] of quantityByProduct.entries()) {
        const prod = productMap.get(productId)!;
        if (!prod.isActive) {
          throw new AppError(`Product "${prod.name}" is currently inactive.`, 400);
        }

        const updated = await Product.findOneAndUpdate(
          { _id: productId, isActive: true, quantity: { $gte: qty } },
          { $inc: { quantity: -qty } },
          { new: true }
        );

        if (!updated) {
          throw new AppError(
            `Insufficient stock for "${prod.name}" (available: ${prod.quantity}, requested: ${qty}).`,
            400
          );
        }

        deducted.push({
          productId,
          quantity: qty,
          previousStock: updated.quantity + qty,
          newStock: updated.quantity,
        });
      }
    } catch (err) {
      // Roll back any already-deducted items so inventory stays consistent
      await Promise.all(
        deducted.map((d) =>
          Product.findByIdAndUpdate(d.productId, { $inc: { quantity: d.quantity } })
        )
      );
      throw err;
    }

    // Build authoritative line items & GST calculation
    const saleItems = [];
    let subtotal = 0;
    let gstTotal = 0;

    for (const [productId, qty] of quantityByProduct.entries()) {
      const prod = productMap.get(productId)!;
      const lineSub = Math.round(prod.sellingPrice * qty * 100) / 100;
      const gstAmount =
        Math.round(lineSub * (prod.gstPercentage / 100) * 100) / 100;
      const lineTotal = Math.round((lineSub + gstAmount) * 100) / 100;

      subtotal += lineSub;
      gstTotal += gstAmount;

      saleItems.push({
        product: prod._id,
        productName: prod.name,
        sku: prod.sku,
        quantity: qty,
        unitPrice: prod.sellingPrice,
        purchasePriceAtSale: prod.purchasePrice,
        gstPercentage: prod.gstPercentage,
        gstAmount,
        lineTotal,
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;
    gstTotal = Math.round(gstTotal * 100) / 100;
    const grossTotal = Math.round((subtotal + gstTotal) * 100) / 100;
    const appliedDiscount = Math.min(discount, grossTotal);
    const totalAmount = Math.round((grossTotal - appliedDiscount) * 100) / 100;

    const invoiceNumber = generateInvoiceNumber();

    try {
      const sale = await Sale.create({
        invoiceNumber,
        ...(customerDoc ? { customer: customerDoc._id } : {}),
        customerName,
        customerPhone,
        items: saleItems,
        subtotal,
        gstTotal,
        discount: appliedDiscount,
        totalAmount,
        paymentMethod,
        paymentReference,
        status: 'completed',
        soldBy: req.user._id,
        ...(clientRequestId ? { clientRequestId } : {}),
        saleDate: new Date(),
      });

      const settings = await Settings.findOne({ key: 'primary' }).lean();

      const invoice = await Invoice.create({
        invoiceNumber,
        sale: sale._id,
        ...(customerDoc ? { customer: customerDoc._id } : {}),
        customerSnapshot: {
          name: customerName,
          email: customerDoc?.email || '',
          phone: customerPhone,
          address: customerDoc?.address || '',
          gstin: customerDoc?.gstin || '',
        },
        businessSnapshot: {
          name: settings?.businessName || 'SmartStock Retail Enterprise',
          address: settings?.businessAddress || '240 Commerce Park, Bengaluru 560001',
          phone: settings?.businessPhone || '+91 80 4120 9900',
          gstin: settings?.businessGstin || '29AABCS1429B1Z5',
        },
        items: saleItems,
        subtotal,
        gstTotal,
        discount: appliedDiscount,
        totalAmount,
        paymentMethod,
        paymentReference,
        paymentStatus: 'paid',
        issuedBy: req.user._id,
        issuedAt: sale.saleDate,
      });

      await StockTransaction.insertMany(
        deducted.map((d) => ({
          product: d.productId,
          type: 'sale' as const,
          quantityChange: -d.quantity,
          previousStock: d.previousStock,
          newStock: d.newStock,
          referenceModel: 'Sale' as const,
          referenceId: sale._id,
          referenceNumber: invoiceNumber,
          reason: `POS Sale (${invoiceNumber})`,
          performedBy: req.user!._id,
        }))
      );

      res.status(201).json({
        success: true,
        data: { sale, invoice },
      });
    } catch (err) {
      // Roll back stock deductions if Sale/Invoice persistence failed
      await Promise.all(
        deducted.map((d) =>
          Product.findByIdAndUpdate(d.productId, { $inc: { quantity: d.quantity } })
        )
      );
      throw err;
    }
  }
);
