import type { Response } from 'express';
import { Product } from '../models/Product.ts';
import { Category } from '../models/Category.ts';
import { Supplier } from '../models/Supplier.ts';
import { StockTransaction } from '../models/StockTransaction.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler } from '../middleware/errorHandler.ts';
import {
  asString,
  escapeRegex,
  parseNonNegativeNumber,
  parsePagination,
  requireObjectId,
  requireString,
} from '../middleware/validate.ts';

export const listProducts = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const search = asString(req.query.search);
    const categoryId = asString(req.query.category);
    const supplierId = asString(req.query.supplier);
    const stockStatus = asString(req.query.stockStatus);
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);

    const filter: Record<string, unknown> = {};

    // Staff only sees active products in POS/Product catalog unless specified
    if (req.user?.role === 'staff') {
      filter.isActive = true;
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { sku: rx }, { barcode: rx }];
    }
    if (categoryId) {
      filter.category = requireObjectId(categoryId, 'category ID');
    }
    if (supplierId) {
      filter.supplier = requireObjectId(supplierId, 'supplier ID');
    }
    if (stockStatus === 'low') {
      filter.$expr = { $lte: ['$quantity', '$minStockLevel'] };
    } else if (stockStatus === 'out') {
      filter.quantity = 0;
    } else if (stockStatus === 'in') {
      filter.$expr = { $gt: ['$quantity', '$minStockLevel'] };
    }

    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name')
        .populate('supplier', 'name phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: products,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  }
);

export const getProduct = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const id = requireObjectId(req.params.id, 'product ID');
    const product = await Product.findById(id)
      .populate('category', 'name')
      .populate('supplier', 'name phone email')
      .lean();
    if (!product) throw new AppError('Product not found.', 404);
    res.json({ success: true, data: product });
  }
);

export const createProduct = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Authentication required.', 401);

    const name = requireString(req.body?.name, 'Product name', 2);
    const sku = requireString(req.body?.sku, 'SKU', 2).toUpperCase();
    const barcode = asString(req.body?.barcode);
    const categoryId = requireObjectId(req.body?.category, 'category ID');
    const supplierId = requireObjectId(req.body?.supplier, 'supplier ID');
    const purchasePrice = parseNonNegativeNumber(req.body?.purchasePrice, 'Purchase price');
    const sellingPrice = parseNonNegativeNumber(req.body?.sellingPrice, 'Selling price');
    const gstPercentage = parseNonNegativeNumber(req.body?.gstPercentage ?? 18, 'GST percentage');
    const quantity = Math.floor(parseNonNegativeNumber(req.body?.quantity ?? 0, 'Quantity'));
    const minStockLevel = Math.floor(
      parseNonNegativeNumber(req.body?.minStockLevel ?? 5, 'Minimum stock level')
    );
    const unit = asString(req.body?.unit, 'pcs') || 'pcs';

    if (gstPercentage > 100) {
      throw new AppError('GST percentage cannot exceed 100%.', 400);
    }

    const [catExists, supExists] = await Promise.all([
      Category.exists({ _id: categoryId }),
      Supplier.exists({ _id: supplierId }),
    ]);
    if (!catExists) throw new AppError('Selected category does not exist.', 400);
    if (!supExists) throw new AppError('Selected supplier does not exist.', 400);

    const product = await Product.create({
      name,
      sku,
      barcode,
      category: categoryId,
      supplier: supplierId,
      purchasePrice,
      sellingPrice,
      gstPercentage,
      quantity,
      minStockLevel,
      unit,
      isActive: true,
    });

    if (quantity > 0) {
      await StockTransaction.create({
        product: product._id,
        type: 'initial',
        quantityChange: quantity,
        previousStock: 0,
        newStock: quantity,
        referenceModel: 'Manual',
        referenceNumber: 'INITIAL-STOCK',
        reason: 'Initial product creation stock',
        performedBy: req.user._id,
      });
    }

    const populated = await Product.findById(product._id)
      .populate('category', 'name')
      .populate('supplier', 'name phone')
      .lean();

    res.status(201).json({ success: true, data: populated });
  }
);

export const updateProduct = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const id = requireObjectId(req.params.id, 'product ID');
    const existing = await Product.findById(id);
    if (!existing) throw new AppError('Product not found.', 404);

    const name = requireString(req.body?.name, 'Product name', 2);
    const sku = requireString(req.body?.sku, 'SKU', 2).toUpperCase();
    const barcode = asString(req.body?.barcode);
    const categoryId = requireObjectId(req.body?.category, 'category ID');
    const supplierId = requireObjectId(req.body?.supplier, 'supplier ID');
    const purchasePrice = parseNonNegativeNumber(req.body?.purchasePrice, 'Purchase price');
    const sellingPrice = parseNonNegativeNumber(req.body?.sellingPrice, 'Selling price');
    const gstPercentage = parseNonNegativeNumber(req.body?.gstPercentage, 'GST percentage');
    const minStockLevel = Math.floor(
      parseNonNegativeNumber(req.body?.minStockLevel, 'Minimum stock level')
    );
    const unit = asString(req.body?.unit, 'pcs') || 'pcs';
    const isActive =
      typeof req.body?.isActive === 'boolean' ? req.body.isActive : existing.isActive;

    if (gstPercentage > 100) {
      throw new AppError('GST percentage cannot exceed 100%.', 400);
    }

    const [catExists, supExists] = await Promise.all([
      Category.exists({ _id: categoryId }),
      Supplier.exists({ _id: supplierId }),
    ]);
    if (!catExists) throw new AppError('Selected category does not exist.', 400);
    if (!supExists) throw new AppError('Selected supplier does not exist.', 400);

    existing.name = name;
    existing.sku = sku;
    existing.barcode = barcode;
    existing.category = categoryId as unknown as typeof existing.category;
    existing.supplier = supplierId as unknown as typeof existing.supplier;
    existing.purchasePrice = purchasePrice;
    existing.sellingPrice = sellingPrice;
    existing.gstPercentage = gstPercentage;
    existing.minStockLevel = minStockLevel;
    existing.unit = unit;
    existing.isActive = isActive;

    await existing.save();

    const populated = await Product.findById(existing._id)
      .populate('category', 'name')
      .populate('supplier', 'name phone')
      .lean();

    res.json({ success: true, data: populated });
  }
);

export const deleteProduct = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const id = requireObjectId(req.params.id, 'product ID');
    const deleted = await Product.findByIdAndDelete(id);
    if (!deleted) throw new AppError('Product not found.', 404);

    res.json({ success: true, message: 'Product deleted successfully.' });
  }
);
