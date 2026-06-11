/**
 * Common reusable Zod schemas.
 *
 * Domain-specific schemas (e.g. restaurant preferences) will live in their
 * own files within this folder. This module holds primitives shared across
 * multiple features.
 */

import { z } from 'zod';

// ── Primitive schemas ──────────────────────────────────────────────────────

/**
 * Non-empty string, trimmed.
 * Trim is applied first so whitespace-only strings are correctly rejected.
 */
export const nonEmptyString = z.string().trim().min(1, 'Value must not be empty');

/** Positive integer (≥ 1). */
export const positiveInt = z
  .number()
  .int('Must be an integer')
  .positive('Must be a positive number');

/** Non-negative integer (≥ 0). */
export const nonNegativeInt = z
  .number()
  .int('Must be an integer')
  .min(0, 'Must be zero or greater');

/** Rating in the range [1.0, 5.0], rounded to one decimal place. */
export const rating = z
  .number()
  .min(1.0, 'Rating must be at least 1.0')
  .max(5.0, 'Rating must be at most 5.0');

/** ISO 8601 date-time string. */
export const isoDateString = z.string().datetime({ message: 'Must be a valid ISO 8601 datetime' });

// ── Pagination schemas ─────────────────────────────────────────────────────

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationInput = z.infer<typeof paginationSchema>;

// ── ID schemas ─────────────────────────────────────────────────────────────

/** UUID v4 string. */
export const uuidSchema = z.string().uuid('Must be a valid UUID');

/** Numeric ID (coerced from string for query-param convenience). */
export const numericIdSchema = z.coerce.number().int().positive('ID must be a positive integer');

// ── Cost / price schemas ───────────────────────────────────────────────────

/** Cost in Indian Rupees — positive integer, capped at ₹50,000. */
export const inrCost = z
  .number()
  .int('Cost must be a whole number in INR')
  .min(1, 'Cost must be at least ₹1')
  .max(50_000, 'Cost must not exceed ₹50,000');

export const priceRangeSchema = z
  .object({
    min: inrCost,
    max: inrCost,
  })
  .refine((range) => range.min <= range.max, {
    message: 'Minimum cost must not exceed maximum cost',
    path: ['min'],
  });

export type PriceRange = z.infer<typeof priceRangeSchema>;
