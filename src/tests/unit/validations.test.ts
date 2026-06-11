/**
 * Unit tests — Common validation schemas and utility functions.
 *
 * Tests cover:
 *   - Common Zod schemas (positive values, ranges, IDs)
 *   - Pagination schema defaults and coercion
 *   - Utility functions (normaliseString, truncate, chunk, etc.)
 *   - API response factory helpers
 */

import { describe, expect, it } from 'vitest';

import { createErrorResponse, createPaginationMeta, createSuccessResponse } from '@/types/api';
import {
  chunk,
  clamp,
  normaliseString,
  omitUndefined,
  round,
  toTitleCase,
  truncate,
  unique,
} from '@/utils/index';
import {
  inrCost,
  nonEmptyString,
  numericIdSchema,
  paginationSchema,
  positiveInt,
  priceRangeSchema,
  rating,
  uuidSchema,
} from '@/validations/index';

// ── nonEmptyString ─────────────────────────────────────────────────────────

describe('nonEmptyString schema', () => {
  it('accepts a normal string', () => {
    expect(nonEmptyString.parse('  hello  ')).toBe('hello');
  });

  it('rejects an empty string', () => {
    expect(() => nonEmptyString.parse('')).toThrow();
  });

  it('rejects a whitespace-only string', () => {
    expect(() => nonEmptyString.parse('   ')).toThrow();
  });
});

// ── positiveInt ────────────────────────────────────────────────────────────

describe('positiveInt schema', () => {
  it('accepts a positive integer', () => {
    expect(positiveInt.parse(1)).toBe(1);
    expect(positiveInt.parse(1000)).toBe(1000);
  });

  it('rejects zero', () => {
    expect(() => positiveInt.parse(0)).toThrow();
  });

  it('rejects a float', () => {
    expect(() => positiveInt.parse(1.5)).toThrow();
  });
});

// ── rating ─────────────────────────────────────────────────────────────────

describe('rating schema', () => {
  it('accepts values within [1.0, 5.0]', () => {
    expect(rating.parse(1.0)).toBe(1.0);
    expect(rating.parse(4.5)).toBe(4.5);
    expect(rating.parse(5.0)).toBe(5.0);
  });

  it('rejects values below 1.0', () => {
    expect(() => rating.parse(0.9)).toThrow();
  });

  it('rejects values above 5.0', () => {
    expect(() => rating.parse(5.1)).toThrow();
  });
});

// ── paginationSchema ───────────────────────────────────────────────────────

describe('paginationSchema', () => {
  it('defaults page to 1 and pageSize to 20', () => {
    const result = paginationSchema.parse({});
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(20);
  });

  it('coerces string page and pageSize from query params', () => {
    const result = paginationSchema.parse({ page: '3', pageSize: '50' });
    expect(result.page).toBe(3);
    expect(result.pageSize).toBe(50);
  });

  it('rejects page < 1', () => {
    expect(() => paginationSchema.parse({ page: 0 })).toThrow();
  });

  it('rejects pageSize > 100', () => {
    expect(() => paginationSchema.parse({ pageSize: 101 })).toThrow();
  });
});

// ── uuidSchema ─────────────────────────────────────────────────────────────

describe('uuidSchema', () => {
  it('accepts a valid UUID v4', () => {
    const id = '550e8400-e29b-41d4-a716-446655440000';
    expect(uuidSchema.parse(id)).toBe(id);
  });

  it('rejects a non-UUID string', () => {
    expect(() => uuidSchema.parse('not-a-uuid')).toThrow();
  });
});

// ── numericIdSchema ────────────────────────────────────────────────────────

describe('numericIdSchema', () => {
  it('coerces a numeric string to a number', () => {
    expect(numericIdSchema.parse('42')).toBe(42);
  });

  it('rejects zero', () => {
    expect(() => numericIdSchema.parse(0)).toThrow();
  });
});

// ── inrCost ────────────────────────────────────────────────────────────────

describe('inrCost schema', () => {
  it('accepts ₹800', () => {
    expect(inrCost.parse(800)).toBe(800);
  });

  it('rejects ₹0', () => {
    expect(() => inrCost.parse(0)).toThrow();
  });

  it('rejects amounts over ₹50,000', () => {
    expect(() => inrCost.parse(50_001)).toThrow();
  });
});

// ── priceRangeSchema ───────────────────────────────────────────────────────

describe('priceRangeSchema', () => {
  it('accepts a valid range', () => {
    const result = priceRangeSchema.parse({ min: 500, max: 1500 });
    expect(result.min).toBe(500);
    expect(result.max).toBe(1500);
  });

  it('accepts equal min and max', () => {
    expect(() => priceRangeSchema.parse({ min: 1000, max: 1000 })).not.toThrow();
  });

  it('rejects min > max', () => {
    expect(() => priceRangeSchema.parse({ min: 2000, max: 1000 })).toThrow();
  });
});

// ── Utility: normaliseString ───────────────────────────────────────────────

describe('normaliseString', () => {
  it('lowercases and trims', () => {
    expect(normaliseString('  Banashankari  ')).toBe('banashankari');
  });

  it('collapses internal whitespace', () => {
    expect(normaliseString('North  Indian')).toBe('north indian');
  });
});

// ── Utility: toTitleCase ───────────────────────────────────────────────────

describe('toTitleCase', () => {
  it('capitalises each word', () => {
    expect(toTitleCase('north indian cuisine')).toBe('North Indian Cuisine');
  });

  it('handles already-titled strings', () => {
    expect(toTitleCase('BANASHANKARI')).toBe('Banashankari');
  });
});

// ── Utility: truncate ──────────────────────────────────────────────────────

describe('truncate', () => {
  it('returns the string unchanged when within limit', () => {
    expect(truncate('hello', 10)).toBe('hello');
  });

  it('truncates and appends ellipsis', () => {
    const result = truncate('This is a long string', 12);
    expect(result.endsWith('…')).toBe(true);
    expect(result.length).toBeLessThanOrEqual(12);
  });
});

// ── Utility: clamp ─────────────────────────────────────────────────────────

describe('clamp', () => {
  it('clamps below min to min', () => expect(clamp(-5, 0, 10)).toBe(0));
  it('clamps above max to max', () => expect(clamp(15, 0, 10)).toBe(10));
  it('returns the value when within range', () => expect(clamp(5, 0, 10)).toBe(5));
});

// ── Utility: round ─────────────────────────────────────────────────────────

describe('round', () => {
  it('rounds to nearest integer by default', () => expect(round(4.6)).toBe(5));
  it('rounds to specified decimal places', () => expect(round(4.567, 2)).toBe(4.57));
});

// ── Utility: unique ────────────────────────────────────────────────────────

describe('unique', () => {
  it('removes duplicate primitives', () => {
    expect(unique([1, 2, 2, 3, 1])).toEqual([1, 2, 3]);
  });
});

// ── Utility: chunk ─────────────────────────────────────────────────────────

describe('chunk', () => {
  it('splits array into chunks of the given size', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('throws for chunk size 0', () => {
    expect(() => chunk([1, 2], 0)).toThrow(RangeError);
  });
});

// ── Utility: omitUndefined ─────────────────────────────────────────────────

describe('omitUndefined', () => {
  it('removes keys with undefined values', () => {
    const result = omitUndefined({ a: 1, b: undefined, c: 'hello' });
    expect(result).toEqual({ a: 1, c: 'hello' });
    expect(result).not.toHaveProperty('b');
  });
});

// ── API response factories ─────────────────────────────────────────────────

describe('createSuccessResponse', () => {
  it('sets success: true and wraps data', () => {
    const res = createSuccessResponse({ id: 1 });
    expect(res.success).toBe(true);
    expect(res.data).toEqual({ id: 1 });
    expect(typeof res.timestamp).toBe('string');
  });
});

describe('createErrorResponse', () => {
  it('sets success: false and populates error', () => {
    const res = createErrorResponse('NOT_FOUND', 'Resource not found');
    expect(res.success).toBe(false);
    expect(res.error.code).toBe('NOT_FOUND');
    expect(res.error.message).toBe('Resource not found');
  });

  it('includes details when provided', () => {
    const res = createErrorResponse('BAD_REQUEST', 'Invalid input', { field: 'name' });
    expect(res.error.details).toEqual({ field: 'name' });
  });
});

describe('createPaginationMeta', () => {
  it('calculates totalPages correctly', () => {
    const meta = createPaginationMeta(1, 10, 25);
    expect(meta.totalPages).toBe(3);
  });

  it('sets hasNextPage and hasPreviousPage correctly', () => {
    const meta = createPaginationMeta(2, 10, 25);
    expect(meta.hasNextPage).toBe(true);
    expect(meta.hasPreviousPage).toBe(true);
  });

  it('sets hasPreviousPage false on first page', () => {
    const meta = createPaginationMeta(1, 10, 25);
    expect(meta.hasPreviousPage).toBe(false);
  });

  it('sets hasNextPage false on last page', () => {
    const meta = createPaginationMeta(3, 10, 25);
    expect(meta.hasNextPage).toBe(false);
  });
});
