import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { User, type IUser, type UserRole } from '../models/User.ts';
import { AppError } from './errorHandler.ts';

const FALLBACK_JWT_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : FALLBACK_JWT_SECRET;
}

export interface AuthenticatedRequest extends Request {
  user?: IUser;
}

export function signToken(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role }, getJwtSecret(), {
    expiresIn: '24h',
  });
}

export async function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Please sign in.', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Invalid authentication token.', 401);
    }

    const decoded = jwt.verify(token, getJwtSecret()) as { sub?: string; role?: UserRole };
    if (!decoded?.sub) {
      throw new AppError('Invalid authentication payload.', 401);
    }

    const user = await User.findById(decoded.sub).select('-password');
    if (!user) {
      throw new AppError('Account no longer exists.', 401);
    }
    if (!user.isActive) {
      throw new AppError('Account is deactivated. Contact an administrator.', 403);
    }

    req.user = user;
    next();
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError || err instanceof jwt.TokenExpiredError) {
      next(new AppError('Session expired or invalid. Please sign in again.', 401));
      return;
    }
    next(err);
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required.', 401));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
          403
        )
      );
      return;
    }
    next();
  };
}
