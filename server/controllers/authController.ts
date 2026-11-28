import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { User } from '../models/User.ts';
import { Customer } from '../models/Customer.ts';
import { Settings } from '../models/Settings.ts';
import { signToken, type AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler } from '../middleware/errorHandler.ts';
import { asString, requireString } from '../middleware/validate.ts';
import { seedBusinessData } from '../utils/seedData.ts';

function formatUserResponse(user: {
  _id: unknown;
  name: string;
  email: string;
  role: string;
  phone: string;
  address: string;
  isActive: boolean;
  createdAt: Date;
}) {
  return {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    address: user.address,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

export const getAuthStatus = asyncHandler(async (_req: Request, res: Response) => {
  const adminCount = await User.countDocuments({ role: 'admin' });
  const settings = await Settings.findOne({ key: 'primary' }).lean();
  res.json({
    success: true,
    initialized: adminCount > 0,
    businessName: settings?.businessName || 'SmartStock Retail Enterprise',
  });
});

export const setupWorkspace = asyncHandler(async (req: Request, res: Response) => {
  const existingAdmin = await User.countDocuments({ role: 'admin' });
  if (existingAdmin > 0) {
    throw new AppError(
      'Workspace is already initialized. Please sign in with your credentials.',
      409
    );
  }

  const name = requireString(req.body?.name, 'Full name', 2);
  const email = requireString(req.body?.email, 'Email', 5).toLowerCase();
  const password = requireString(req.body?.password, 'Password', 6);
  const phone = asString(req.body?.phone);
  const businessName = asString(req.body?.businessName, 'SmartStock Retail Enterprise');
  const seedDemo = req.body?.seedDemoData !== false;

  const hashedPassword = await bcrypt.hash(password, 10);

  const admin = await User.create({
    name,
    email,
    password: hashedPassword,
    role: 'admin',
    phone,
    isActive: true,
  });

  await Settings.findOneAndUpdate(
    { key: 'primary' },
    { businessName },
    { upsert: true, new: true }
  );

  if (seedDemo) {
    await seedBusinessData(admin._id, businessName);
  }

  const token = signToken(String(admin._id), admin.role);

  res.status(201).json({
    success: true,
    token,
    user: formatUserResponse(admin),
  });
});

export const registerCustomer = asyncHandler(async (req: Request, res: Response) => {
  const name = requireString(req.body?.name, 'Full name', 2);
  const email = requireString(req.body?.email, 'Email', 5).toLowerCase();
  const password = requireString(req.body?.password, 'Password', 6);
  const phone = requireString(req.body?.phone, 'Phone number', 6);
  const address = asString(req.body?.address);

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    role: 'customer',
    phone,
    address,
    isActive: true,
  });

  // Link or create customer record for purchase/invoice lookup
  const existingCustomer = await Customer.findOne({
    $or: [{ email }, { phone }],
    userId: null,
  });

  if (existingCustomer) {
    existingCustomer.userId = user._id;
    existingCustomer.name = existingCustomer.name || name;
    await existingCustomer.save();
  } else {
    await Customer.create({
      name,
      email,
      phone,
      address,
      userId: user._id,
    });
  }

  const token = signToken(String(user._id), user.role);

  res.status(201).json({
    success: true,
    token,
    user: formatUserResponse(user),
  });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const email = requireString(req.body?.email, 'Email', 4).toLowerCase();
  const password = requireString(req.body?.password, 'Password', 1);

  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('Account is deactivated. Contact an administrator.', 403);
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(String(user._id), user.role);

  res.json({
    success: true,
    token,
    user: formatUserResponse(user),
  });
});

export const getProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required.', 401);
  res.json({
    success: true,
    user: formatUserResponse(req.user),
  });
});

export const updateProfile = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Authentication required.', 401);

    const name = requireString(req.body?.name, 'Full name', 2);
    const phone = asString(req.body?.phone);
    const address = asString(req.body?.address);

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { name, phone, address },
      { new: true, runValidators: true }
    );

    if (!updated) throw new AppError('User not found.', 404);

    if (updated.role === 'customer') {
      await Customer.findOneAndUpdate(
        { userId: updated._id },
        { name, phone, address }
      );
    }

    res.json({
      success: true,
      user: formatUserResponse(updated),
    });
  }
);

export const changePassword = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Authentication required.', 401);

    const currentPassword = requireString(
      req.body?.currentPassword,
      'Current password',
      1
    );
    const newPassword = requireString(req.body?.newPassword, 'New password', 6);

    const userWithPassword = await User.findById(req.user._id).select('+password');
    if (!userWithPassword) throw new AppError('User not found.', 404);

    const isMatch = await bcrypt.compare(currentPassword, userWithPassword.password);
    if (!isMatch) {
      throw new AppError('Current password is incorrect.', 400);
    }

    userWithPassword.password = await bcrypt.hash(newPassword, 10);
    await userWithPassword.save();

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  }
);
