/**
 * Application error hierarchy.
 *
 * All custom errors extend `AppError` so call sites can catch the entire tree
 * with a single `instanceof AppError` check while still being able to
 * distinguish specific failure modes with narrower checks.
 *
 * Each subclass carries an HTTP status code so Route Handlers can map errors
 * to responses without a large switch statement.
 *
 * Error codes follow the pattern DOMAIN_NOUN_VERB, e.g. `VALIDATION_INPUT_INVALID`.
 */

// ── Error codes ────────────────────────────────────────────────────────────

export const ErrorCode = {
  // Generic
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  BAD_REQUEST: 'BAD_REQUEST',

  // Validation
  VALIDATION_INPUT_INVALID: 'VALIDATION_INPUT_INVALID',

  // Configuration
  CONFIGURATION_MISSING: 'CONFIGURATION_MISSING',
  CONFIGURATION_INVALID: 'CONFIGURATION_INVALID',

  // Rate limiting
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',

  // External services (Phase 5+)
  GEMINI_UNAVAILABLE: 'GEMINI_UNAVAILABLE',
  GEMINI_INVALID_RESPONSE: 'GEMINI_INVALID_RESPONSE',
  GEMINI_RATE_LIMITED: 'GEMINI_RATE_LIMITED',

  // Database (Phase 3+)
  DATABASE_CONNECTION_FAILED: 'DATABASE_CONNECTION_FAILED',
  DATABASE_QUERY_FAILED: 'DATABASE_QUERY_FAILED',

  // Cache (Phase 6+)
  CACHE_UNAVAILABLE: 'CACHE_UNAVAILABLE',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

// ── Base class ─────────────────────────────────────────────────────────────

/**
 * Base error for all application-level failures.
 * Never throw `AppError` directly — use a specific subclass.
 */
export abstract class AppError extends Error {
  abstract readonly statusCode: number;
  readonly code: ErrorCode;
  readonly isOperational: boolean;

  constructor(message: string, code: ErrorCode, isOperational = true) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.isOperational = isOperational;

    // Restore prototype chain (required when extending built-in Error in TS)
    Object.setPrototypeOf(this, new.target.prototype);

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
    };
  }
}

// ── Concrete error classes ─────────────────────────────────────────────────

/** 400 — Client supplied invalid or malformed input. */
export class ValidationError extends AppError {
  readonly statusCode = 400;
  readonly issues?: unknown[];

  constructor(message: string, issues?: unknown[]) {
    super(message, ErrorCode.VALIDATION_INPUT_INVALID);
    this.issues = issues;
  }

  override toJSON(): Record<string, unknown> {
    return { ...super.toJSON(), ...(this.issues && { issues: this.issues }) };
  }
}

/** 400 — Generic bad request that isn't a schema validation failure. */
export class BadRequestError extends AppError {
  readonly statusCode = 400;

  constructor(message: string) {
    super(message, ErrorCode.BAD_REQUEST);
  }
}

/** 404 — A requested resource does not exist. */
export class NotFoundError extends AppError {
  readonly statusCode = 404;

  constructor(resource: string, identifier?: string | number) {
    const detail = identifier !== undefined ? ` (id: ${String(identifier)})` : '';
    super(`${resource} not found${detail}`, ErrorCode.NOT_FOUND);
  }
}

/** 429 — The caller has exceeded the allowed request rate. */
export class RateLimitError extends AppError {
  readonly statusCode = 429;

  constructor(message = 'Too many requests — please wait before retrying.') {
    super(message, ErrorCode.RATE_LIMIT_EXCEEDED);
  }
}

/**
 * 500 — Unexpected server-side failure.
 * Mark as non-operational (`isOperational = false`) to signal that the process
 * should restart after these, unlike expected, recoverable errors.
 */
export class InternalError extends AppError {
  readonly statusCode = 500;

  constructor(message = 'An unexpected error occurred.', cause?: unknown) {
    super(message, ErrorCode.INTERNAL_SERVER_ERROR, false);

    if (cause instanceof Error) {
      this.stack = `${this.stack ?? ''}\nCaused by: ${cause.stack ?? cause.message}`;
    }
  }
}

/** 500 — Application started with an invalid or incomplete configuration. */
export class ConfigurationError extends AppError {
  readonly statusCode = 500;

  constructor(message: string) {
    super(message, ErrorCode.CONFIGURATION_MISSING, false);
  }
}

// ── Utility helpers ────────────────────────────────────────────────────────

/**
 * Returns `true` when `err` is an operational `AppError` — i.e. a known,
 * anticipated failure that does not warrant crashing the process.
 */
export function isOperationalError(err: unknown): err is AppError {
  return err instanceof AppError && err.isOperational;
}

/**
 * Coerces any thrown value to an `Error` instance so it is always safe to
 * access `.message` and `.stack`.
 */
export function toError(err: unknown): Error {
  if (err instanceof Error) return err;
  return new Error(String(err));
}
