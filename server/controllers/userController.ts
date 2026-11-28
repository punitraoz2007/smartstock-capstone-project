import bcrypt from 'bcryptjs';
import type { Response } from 'express';
import { User, type UserRole } from '../models/User.ts';
import { Customer } from '../models/Customer.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler } from '../middleware/errorHandler.ts';
import {
  asString,
  escapeRegex,
  parsePagination,
  requireObjectId,
  requireString,
} from '../middleware/validate.ts';

const ALLOWED_ROLES: UserRole[] = ['admin', 'manager', 'staff', 'customer'];

export const listUsers = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const search = asString(req.query.search);
  const roleFilter = asString(req.query.role);
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);

  const filter: Record<string, unknown> = {};
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }
  if (roleFilter && ALLOWED_ROLES.includes(roleFilter as UserRole)) {
    filter.role = roleFilter;
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: users,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  });
});

export const createUser = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const name = requireString(req.body?.name, 'Name', 2);
  const email = requireString(req.body?.email, 'Email', 5).toLowerCase();
  const password = requireString(req.body?.password, 'Password', 6);
  const role = requireString(req.body?.role, 'Role') as UserRole;
  const phone = asString(req.body?.phone);
  const address = asString(req.body?.address);

  if (!ALLOWED_ROLES.includes(role)) {
    throw new AppError('Invalid role specified.', 400);
  }

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('A user with this email already exists.', 409);
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    role,
    phone,
    address,
    isActive: true,
  });

  if (role === 'customer') {
    await Customer.create({
      name,
      email,
      phone: phone || 'N/A',
      address,
      userId: user._id,
    });
  }

  res.status(201).json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      address: user.address,
      isActive: user.isActive,
      createdAt: user.createdAt,
    },
  });
});

export const updateUser = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = requireObjectId(req.params.id, 'user ID');
  const user = await User.findById(id);
  if (!user) throw new AppError('User not found.', 404);

  const name = req.body?.name !== undefined ? requireString(req.body.name, 'Name', 2) : user.name;
  const phone = req.body?.phone !== undefined ? asString(req.body.phone) : user.phone;
  const address = req.body?.address !== undefined ? asString(req.body.address) : user.address;
  const isActive =
    typeof req.body?.isActive === 'boolean' ? req.body.isActive : user.isActive;

  let role = user.role;
  if (req.body?.role !== undefined) {
    const requestedRole = asString(req.body.role) as UserRole;
    if (!ALLOWED_ROLES.includes(requestedRole)) {
      throw new AppError('Invalid role specified.', 400);
    }
    role = requestedRole;
  }

  // Prevent admin from deactivating or demoting themselves
  if (String(user._id) === String(req.user?._id)) {
    if (!isActive) {
      throw new AppError('You cannot deactivate your own active session.', 400);
    }
    if (role !== 'admin') {
      throw new AppError('You cannot remove your own administrator role.', 400);
    }
  }

  user.name = name;
  user.phone = phone;
  user.address = address;
  user.role = role;
  user.isActive = isActive;

  if (typeof req.body?.password === 'string' && req.body.password.trim().length > 0) {
    if (req.body.password.trim().length < 6) {
      throw new AppError('Password must be at least 6 characters.', 400);
    }
    user.password = await bcrypt.hash(req.body.password.trim(), 10);
  }

  await user.save();

  res.json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      address: user.address,
      isActive: user.isActive,
      createdAt: user.createdAt,
    },
  });
});

export const deleteUser = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = requireObjectId(req.params.id, 'user ID');
  if (String(req.user?._id) === id) {
    throw new AppError('You cannot delete your own administrator account.', 400);
  }

  const deleted = await User.findByIdAndDelete(id);
  if (!deleted) throw new AppError('User not found.', 404);

  res.json({
    success: true,
    message: 'User deleted successfully.',
  });
});
