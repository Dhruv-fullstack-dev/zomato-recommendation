/**
 * Barrel export for all validation schemas.
 *
 * Import from `@/validations` rather than from individual files so the
 * internal structure can be reorganised without breaking consumers.
 */

export {
  inrCost,
  isoDateString,
  nonEmptyString,
  nonNegativeInt,
  numericIdSchema,
  paginationSchema,
  positiveInt,
  priceRangeSchema,
  rating,
  uuidSchema,
} from './common';

export type { PaginationInput, PriceRange } from './common';
