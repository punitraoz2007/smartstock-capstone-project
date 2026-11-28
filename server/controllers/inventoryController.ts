import type { Response } from 'express';
import { Product } from '../models/Product.ts';
import { StockTransaction } from '../models/StockTransaction.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler } from '../middleware/errorHandler.ts';
import {
  asString,
  parsePagination,
  parsePositiveInt,
  requireObjectId,
  requireString,
} from '../middleware/validate.ts';

export const getInventoryOverview = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    const [products, lowStockProducts] = await Promise.all([
      Product.find()
        .populate('category', 'name')
        .populate('supplier', 'name')
        .sort({ quantity: 1, name: 1 })
        .lean(),
      Product.find({ $expr: { $lte: ['$quantity', '$minStockLevel'] } })
        .populate('category', 'name')
        .populate('supplier', 'name phone')
        .sort({ quantity: 1 })
        .lean(),
    ]);

    const totalUnits = products.reduce((s, p) => s + p.quantity, 0);
    const totalValuationCost = Math.round(
      products.reduce((s, p) => s + p.quantity * p.purchasePrice, 0) * 100
    ) / 100;
    const totalValuationRetail = Math.round(
      products.reduce((s, p) => s + p.quantity * p.sellingPrice, 0) * 100
    ) / 100;
    const outOfStockCount = products.filter((p) => p.quantity === 0).length;

    res.json({
      success: true,
      summary: {
        totalSkus: products.length,
        totalUnits,
        lowStockCount: lowStockProducts.length,
        outOfStockCount,
        totalValuationCost,
        totalValuationRetail,
      },
      lowStockProducts,
      products,
    });
  }
);

export const adjustStock = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Authentication required.', 401);

    const productId = requireObjectId(req.body?.productId, 'product ID');
    const direction = requireString(req.body?.direction, 'Adjustment direction');
    const quantity = parsePositiveInt(req.body?.quantity, 'Quantity');
    const reason = requireString(req.body?.reason, 'Adjustment reason', 3);

    if (direction !== 'in' && direction !== 'out') {
      throw new AppError('Direction must be "in" or "out".', 400);
    }

    let updatedProduct;
    if (direction === 'out') {
      updatedProduct = await Product.findOneAndUpdate(
        { _id: productId, quantity: { $gte: quantity } },
        { $inc: { quantity: -quantity } },
        { new: true }
      );
      if (!updatedProduct) {
        const exists = await Product.exists({ _id: productId });
        if (!exists) throw new AppError('Product not found.', 404);
        throw new AppError(
          `Cannot deduct ${quantity} units: insufficient available stock.`,
          400
        );
      }
    } else {
      updatedProduct = await Product.findOneAndUpdate(
        { _id: productId },
        { $inc: { quantity } },
        { new: true }
      );
      if (!updatedProduct) throw new AppError('Product not found.', 404);
    }

    const change = direction === 'in' ? quantity : -quantity;
    const newStock = updatedProduct.quantity;
    const previousStock = newStock - change;

    const tx = await StockTransaction.create({
      product: updatedProduct._id,
      type: direction === 'in' ? 'adjustment_in' : 'adjustment_out',
      quantityChange: change,
      previousStock,
      newStock,
      referenceModel: 'Manual',
      referenceNumber: `ADJ-${Date.now().toString().slice(-6)}`,
      reason,
      performedBy: req.user._id,
    });

    res.status(201).json({
      success: true,
      data: {
        product: updatedProduct,
        transaction: tx,
      },
    });
  }
);

export const listStockTransactions = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const productId = asString(req.query.productId);
    const type = asString(req.query.type);
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);

    const filter: Record<string, unknown> = {};
    if (productId) {
      filter.product = requireObjectId(productId, 'product ID');
    }
    if (
      type &&
      ['purchase', 'sale', 'adjustment_in', 'adjustment_out', 'initial'].includes(type)
    ) {
      filter.type = type;
    }

    const [transactions, total] = await Promise.all([
      StockTransaction.find(filter)
        .populate('product', 'name sku unit')
        .populate('performedBy', 'name role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      StockTransaction.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: transactions,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  }
);
