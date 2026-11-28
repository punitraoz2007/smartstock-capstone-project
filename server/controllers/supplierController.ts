import type { Response } from 'express';
import { Supplier } from '../models/Supplier.ts';
import { Product } from '../models/Product.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler } from '../middleware/errorHandler.ts';
import {
  asString,
  escapeRegex,
  parsePagination,
  requireObjectId,
  requireString,
} from '../middleware/validate.ts';

export const listSuppliers = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const search = asString(req.query.search);
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);

    const filter: Record<string, unknown> = {};
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { name: rx },
        { contactPerson: rx },
        { phone: rx },
        { gstin: rx },
      ];
    }

    const [suppliers, total] = await Promise.all([
      Supplier.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Supplier.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: suppliers,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  }
);

export const createSupplier = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const name = requireString(req.body?.name, 'Supplier name', 2);
    const phone = requireString(req.body?.phone, 'Phone number', 5);
    const contactPerson = asString(req.body?.contactPerson);
    const email = asString(req.body?.email).toLowerCase();
    const address = asString(req.body?.address);
    const gstin = asString(req.body?.gstin).toUpperCase();
    const notes = asString(req.body?.notes);

    const supplier = await Supplier.create({
      name,
      phone,
      contactPerson,
      email,
      address,
      gstin,
      notes,
    });

    res.status(201).json({ success: true, data: supplier });
  }
);

export const updateSupplier = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const id = requireObjectId(req.params.id, 'supplier ID');
    const name = requireString(req.body?.name, 'Supplier name', 2);
    const phone = requireString(req.body?.phone, 'Phone number', 5);

    const supplier = await Supplier.findByIdAndUpdate(
      id,
      {
        name,
        phone,
        contactPerson: asString(req.body?.contactPerson),
        email: asString(req.body?.email).toLowerCase(),
        address: asString(req.body?.address),
        gstin: asString(req.body?.gstin).toUpperCase(),
        notes: asString(req.body?.notes),
      },
      { new: true, runValidators: true }
    );

    if (!supplier) throw new AppError('Supplier not found.', 404);
    res.json({ success: true, data: supplier });
  }
);

export const deleteSupplier = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const id = requireObjectId(req.params.id, 'supplier ID');
    const linkedProducts = await Product.countDocuments({ supplier: id });
    if (linkedProducts > 0) {
      throw new AppError(
        `Cannot delete supplier linked to ${linkedProducts} product(s).`,
        400
      );
    }

    const deleted = await Supplier.findByIdAndDelete(id);
    if (!deleted) throw new AppError('Supplier not found.', 404);

    res.json({ success: true, message: 'Supplier deleted successfully.' });
  }
);
