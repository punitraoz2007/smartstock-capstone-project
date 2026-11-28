import type { Response } from 'express';
import { Customer } from '../models/Customer.ts';
import { Sale } from '../models/Sale.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler } from '../middleware/errorHandler.ts';
import {
  asString,
  escapeRegex,
  parsePagination,
  requireObjectId,
  requireString,
} from '../middleware/validate.ts';

export const listCustomers = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const search = asString(req.query.search);
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);

    const filter: Record<string, unknown> = {};
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { gstin: rx }];
    }

    const [customers, total] = await Promise.all([
      Customer.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Customer.countDocuments(filter),
    ]);

    const customerIds = customers.map((c) => c._id);
    const orderStats = await Sale.aggregate([
      { $match: { customer: { $in: customerIds }, status: 'completed' } },
      {
        $group: {
          _id: '$customer',
          orderCount: { $sum: 1 },
          totalSpent: { $sum: '$totalAmount' },
        },
      },
    ]);
    const statsMap = new Map(orderStats.map((s) => [String(s._id), s]));

    const data = customers.map((c) => {
      const st = statsMap.get(String(c._id));
      return {
        ...c,
        orderCount: st?.orderCount || 0,
        totalSpent: Math.round((st?.totalSpent || 0) * 100) / 100,
      };
    });

    res.json({
      success: true,
      data,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  }
);

export const createCustomer = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const name = requireString(req.body?.name, 'Customer name', 2);
    const phone = requireString(req.body?.phone, 'Phone number', 5);
    const email = asString(req.body?.email).toLowerCase();
    const address = asString(req.body?.address);
    const gstin = asString(req.body?.gstin).toUpperCase();

    const customer = await Customer.create({
      name,
      phone,
      email,
      address,
      gstin,
    });

    res.status(201).json({ success: true, data: customer });
  }
);

export const updateCustomer = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const id = requireObjectId(req.params.id, 'customer ID');
    const name = requireString(req.body?.name, 'Customer name', 2);
    const phone = requireString(req.body?.phone, 'Phone number', 5);

    const customer = await Customer.findByIdAndUpdate(
      id,
      {
        name,
        phone,
        email: asString(req.body?.email).toLowerCase(),
        address: asString(req.body?.address),
        gstin: asString(req.body?.gstin).toUpperCase(),
      },
      { new: true, runValidators: true }
    );

    if (!customer) throw new AppError('Customer not found.', 404);
    res.json({ success: true, data: customer });
  }
);

export const deleteCustomer = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const id = requireObjectId(req.params.id, 'customer ID');
    const deleted = await Customer.findByIdAndDelete(id);
    if (!deleted) throw new AppError('Customer not found.', 404);

    res.json({ success: true, message: 'Customer deleted successfully.' });
  }
);
