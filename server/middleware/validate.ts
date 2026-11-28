import mongoose from 'mongoose';
import { AppError } from './errorHandler.ts';

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function asString(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim();
}

export function requireString(value: unknown, fieldName: string, minLen = 1): string {
  if (typeof value !== 'string' || value.trim().length < minLen) {
    throw new AppError(
      minLen > 1
        ? `${fieldName} must be at least ${minLen} characters.`
        : `${fieldName} is required.`,
      400
    );
  }
  return value.trim();
}

export function requireObjectId(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !mongoose.Types.ObjectId.isValid(value)) {
    throw new AppError(`Invalid ${fieldName}.`, 400);
  }
  return value;
}

export function parseNonNegativeNumber(value: unknown, fieldName: string): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(`${fieldName} must be a non-negative number.`, 400);
  }
  return Math.round(num * 100) / 100;
}

export function parsePositiveInt(value: unknown, fieldName: string): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(`${fieldName} must be a positive whole number.`, 400);
  }
  return num;
}

export function parsePagination(query: Record<string, unknown>): {
  page: number;
  limit: number;
  skip: number;
} {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit =
    Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 20;
  return { page, limit, skip: (page - 1) * limit };
}
