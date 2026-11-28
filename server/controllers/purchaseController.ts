import crypto from 'crypto';
import type { Response } from 'express';
import { Purchase } from '../models/Purchase.ts';
import { Product } from '../models/Product.ts';
import { Supplier } from '../models/Supplier.ts';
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

function generatePurchaseNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `PO-${year}-${suffix}`;
}

export const listPurchases = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const search = asString(req.query.search);
    const supplierId = asString(req.query.supplier);
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);

    const filter: Record<string, unknown> = {};
    if (search) {
      filter.purchaseNumber = new RegExp(escapeRegex(search), 'i');
    }
    if (supplierId) {
      filter.supplier = requireObjectId(supplierId, 'supplier ID');
    }

    const [purchases, total] = await Promise.all([
      Purchase.find(filter)
        .populate('supplier', 'name phone gstin')
        .populate('purchasedBy', 'name role')
        .sort({ purchaseDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Purchase.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: purchases,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  }
);

export const createPurchase = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Authentication required.', 401);

    const supplierId = requireObjectId(req.body?.supplier, 'supplier ID');
    const supplierExists = await Supplier.exists({ _id: supplierId });
    if (!supplierExists) throw new AppError('Selected supplier not found.', 404);

    const rawItems = req.body?.items;
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      throw new AppError('Purchase must contain at least one product item.', 400);
    }

    const notes = asString(req.body?.notes);
    const purchaseNumber = generatePurchaseNumber();

    // Validate and aggregate items
    const itemMap = new Map<string, { quantity: number; unitCost: number }>();
    for (const raw of rawItems) {
      const productId = requireObjectId(raw?.product, 'product ID');
      const quantity = parsePositiveInt(raw?.quantity, 'Item quantity');
      const unitCost = parseNonNegativeNumber(raw?.unitCost, 'Unit cost');

      const existing = itemMap.get(productId);
      if (existing) {
        existing.quantity += quantity;
        existing.unitCost = unitCost;
      } else {
        itemMap.set(productId, { quantity, unitCost });
      }
    }

    const productDocs = await Product.find({
      _id: { $in: Array.from(itemMap.keys()) },
    });
    if (productDocs.length !== itemMap.size) {
      throw new AppError('One or more selected products were not found.', 404);
    }
    const productMap = new Map(productDocs.map((p) => [String(p._id), p]));

    const purchaseItems = [];
    let subtotal = 0;
    let gstTotal = 0;

    for (const [productId, line] of itemMap.entries()) {
      const prod = productMap.get(productId)!;
      const lineSub = Math.round(line.quantity * line.unitCost * 100) / 100;
      const gstAmount =
        Math.round(lineSub * (prod.gstPercentage / 100) * 100) / 100;
      const totalCost = Math.round((lineSub + gstAmount) * 100) / 100;

      subtotal += lineSub;
      gstTotal += gstAmount;

      purchaseItems.push({
        product: prod._id,
        productName: prod.name,
        sku: prod.sku,
        quantity: line.quantity,
        unitCost: line.unitCost,
        gstPercentage: prod.gstPercentage,
        gstAmount,
        totalCost,
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;
    gstTotal = Math.round(gstTotal * 100) / 100;
    const totalAmount = Math.round((subtotal + gstTotal) * 100) / 100;

    const purchase = await Purchase.create({
      purchaseNumber,
      supplier: supplierId,
      items: purchaseItems,
      subtotal,
      gstTotal,
      totalAmount,
      status: 'received',
      notes,
      purchasedBy: req.user._id,
      purchaseDate: new Date(),
    });

    // Atomically increment product quantities & log stock ledger
    const ledgerEntries = [];
    for (const item of purchaseItems) {
      const updated = await Product.findByIdAndUpdate(
        item.product,
        {
          $inc: { quantity: item.quantity },
          $set: { purchasePrice: item.unitCost },
        },
        { new: true }
      );
      if (updated) {
        ledgerEntries.push({
          product: updated._id,
          type: 'purchase' as const,
          quantityChange: item.quantity,
          previousStock: updated.quantity - item.quantity,
          newStock: updated.quantity,
          referenceModel: 'Purchase' as const,
          referenceId: purchase._id,
          referenceNumber: purchase.purchaseNumber,
          reason: `Supplier purchase (${purchase.purchaseNumber})`,
          performedBy: req.user._id,
        });
      }
    }

    if (ledgerEntries.length > 0) {
      await StockTransaction.insertMany(ledgerEntries);
    }

    const populated = await Purchase.findById(purchase._id)
      .populate('supplier', 'name phone gstin')
      .populate('purchasedBy', 'name role')
      .lean();

    res.status(201).json({ success: true, data: populated });
  }
);
