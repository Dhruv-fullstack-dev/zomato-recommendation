/**
 * Shared API response contracts.
 *
 * All Route Handlers must return one of these shapes so the frontend can
 * handle success and failure uniformly. Using a discriminated union on
 * `success` allows exhaustive type-narrowing at the call site.
 *
 * Usage (Route Handler):
 *   return NextResponse.json(createSuccessResponse(data));
 *   return NextResponse.json(createErrorResponse('NOT_FOUND', 'Resource not found'), { status: 404 });
 *
 * Usage (client):
 *   const result: ApiResponse<Restaurant[]> = await fetch(...).then(r => r.json());
 *   if (result.success) {
 *     // result.data is Restaurant[]
 *   } else {
 *     // result.error.message is a string
 *   }
 */

// ── Core shapes ────────────────────────────────────────────────────────────

export interface SuccessResponse<T> {
  readonly success: true;
  readonly data: T;
  readonly timestamp: string;
}

export interface ApiError {
  readonly code: string;
  readonly message: string;
  readonly details?: unknown;
}

export interface ErrorResponse {
  readonly success: false;
  readonly error: ApiError;
  readonly timestamp: string;
}

/** Discriminated union — narrow with `if (response.success)`. */
export type ApiResponse<T> = SuccessResponse<T> | ErrorResponse;

// ── Pagination ─────────────────────────────────────────────────────────────

export interface PaginationMeta {
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
}

export interface PaginatedData<T> {
  readonly items: T[];
  readonly pagination: PaginationMeta;
}

export type PaginatedResponse<T> = SuccessResponse<PaginatedData<T>>;

// ── Factory helpers ────────────────────────────────────────────────────────

export function createSuccessResponse<T>(data: T): SuccessResponse<T> {
  return {
    success: true,
    data,
    timestamp: new Date().toISOString(),
  };
}

export function createErrorResponse(
  code: string,
  message: string,
  details?: unknown,
): ErrorResponse {
  return {
    success: false,
    error: { code, message, ...(details !== undefined && { details }) },
    timestamp: new Date().toISOString(),
  };
}

export function createPaginationMeta(
  page: number,
  pageSize: number,
  totalItems: number,
): PaginationMeta {
  const totalPages = Math.ceil(totalItems / pageSize);
  return {
    page,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}
