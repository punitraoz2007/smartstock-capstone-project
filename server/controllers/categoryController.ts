import type { Response } from 'express';
import { Category } from '../models/Category.ts';
import { Product } from '../models/Product.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler } from '../middleware/errorHandler.ts';
import {
  asString,
  escapeRegex,
  requireObjectId,
  requireString,
} from '../middleware/validate.ts';

export const listCategories = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const search = asString(req.query.search);
    const filter: Record<string, unknown> = {};
    if (search) {
      filter.name = new RegExp(escapeRegex(search), 'i');
    }

    const categories = await Category.find(filter).sort({ name: 1 }).lean();
    const counts = await Product.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

    const data = categories.map((cat) => ({
      ...cat,
      productCount: countMap.get(String(cat._id)) || 0,
    }));

    res.json({ success: true, data });
  }
);

export const createCategory = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const name = requireString(req.body?.name, 'Category name', 2);
    const description = asString(req.body?.description);

    const category = await Category.create({ name, description, isActive: true });
    res.status(201).json({ success: true, data: category });
  }
);

export const updateCategory = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const id = requireObjectId(req.params.id, 'category ID');
    const name = requireString(req.body?.name, 'Category name', 2);
    const description = asString(req.body?.description);
    const isActive =
      typeof req.body?.isActive === 'boolean' ? req.body.isActive : true;

    const category = await Category.findByIdAndUpdate(
      id,
      { name, description, isActive },
      { new: true, runValidators: true }
    );
    if (!category) throw new AppError('Category not found.', 404);

    res.json({ success: true, data: category });
  }
);

export const deleteCategory = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const id = requireObjectId(req.params.id, 'category ID');
    const linkedProducts = await Product.countDocuments({ category: id });
    if (linkedProducts > 0) {
      throw new AppError(
        `Cannot delete category with ${linkedProducts} linked product(s). Reassign products first.`,
        400
      );
    }

    const deleted = await Category.findByIdAndDelete(id);
    if (!deleted) throw new AppError('Category not found.', 404);

    res.json({ success: true, message: 'Category deleted successfully.' });
  }
);
