import type { Response } from 'express';
import { Invoice } from '../models/Invoice.ts';
import { Customer } from '../models/Customer.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler } from '../middleware/errorHandler.ts';
import {
  asString,
  escapeRegex,
  parsePagination,
  requireObjectId,
} from '../middleware/validate.ts';

export const listInvoices = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Authentication required.', 401);

    const search = asString(req.query.search);
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);

    const filter: Record<string, unknown> = {};

    if (req.user.role === 'staff') {
      filter.issuedBy = req.user._id;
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
      filter.$or = [
        { invoiceNumber: rx },
        { 'customerSnapshot.name': rx },
        { 'customerSnapshot.phone': rx },
      ];
    }

    const [invoices, total] = await Promise.all([
      Invoice.find(filter)
        .populate('issuedBy', 'name role')
        .sort({ issuedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Invoice.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: invoices,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  }
);

export const getInvoice = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Authentication required.', 401);
    const id = requireObjectId(req.params.id, 'invoice ID');

    const invoice = await Invoice.findById(id)
      .populate('issuedBy', 'name role')
      .lean();

    if (!invoice) throw new AppError('Invoice not found.', 404);

    if (
      req.user.role === 'staff' &&
      String((invoice.issuedBy as { _id?: unknown })?._id || invoice.issuedBy) !==
        String(req.user._id)
    ) {
      throw new AppError('Access denied to another staff member invoice.', 403);
    }

    if (req.user.role === 'customer') {
      const customerDoc = await Customer.findOne({ userId: req.user._id }).lean();
      if (!customerDoc || String(invoice.customer || '') !== String(customerDoc._id)) {
        throw new AppError('Access denied to this invoice.', 403);
      }
    }

    res.json({ success: true, data: invoice });
  }
);
