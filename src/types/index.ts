/**
 * Barrel export for all shared types.
 *
 * Import shared types from `@/types` rather than from their individual
 * modules so consumers aren't coupled to the internal file layout.
 */

export type {
  ApiError,
  ApiResponse,
  ErrorResponse,
  PaginatedData,
  PaginatedResponse,
  PaginationMeta,
  SuccessResponse,
} from './api';

export { createErrorResponse, createPaginationMeta, createSuccessResponse } from './api';
