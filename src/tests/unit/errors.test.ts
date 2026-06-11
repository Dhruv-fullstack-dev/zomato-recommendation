/**
 * Unit tests — Error hierarchy.
 *
 * Verifies that each error class:
 *   - Is an instance of AppError and its own class
 *   - Carries the correct HTTP status code
 *   - Carries the correct error code
 *   - Serialises to JSON correctly
 *   - Has isOperational set appropriately
 */

import { describe, expect, it } from 'vitest';

import {
  AppError,
  BadRequestError,
  ConfigurationError,
  ErrorCode,
  InternalError,
  NotFoundError,
  RateLimitError,
  ValidationError,
  isOperationalError,
  toError,
} from '@/lib/errors';

// ── ValidationError ────────────────────────────────────────────────────────

describe('ValidationError', () => {
  it('is an instance of AppError', () => {
    const err = new ValidationError('bad input');
    expect(err).toBeInstanceOf(AppError);
    expect(err).toBeInstanceOf(ValidationError);
  });

  it('has statusCode 400', () => {
    expect(new ValidationError('x').statusCode).toBe(400);
  });

  it('has code VALIDATION_INPUT_INVALID', () => {
    expect(new ValidationError('x').code).toBe(ErrorCode.VALIDATION_INPUT_INVALID);
  });

  it('attaches issues to the JSON output when provided', () => {
    const issues = [{ path: 'name', message: 'required' }];
    const err = new ValidationError('bad', issues);
    const json = err.toJSON();
    expect(json.issues).toEqual(issues);
  });

  it('omits issues from JSON when not provided', () => {
    const json = new ValidationError('bad').toJSON();
    expect(json).not.toHaveProperty('issues');
  });

  it('is operational', () => {
    expect(new ValidationError('x').isOperational).toBe(true);
  });
});

// ── BadRequestError ────────────────────────────────────────────────────────

describe('BadRequestError', () => {
  it('has statusCode 400', () => {
    expect(new BadRequestError('bad').statusCode).toBe(400);
  });

  it('has code BAD_REQUEST', () => {
    expect(new BadRequestError('bad').code).toBe(ErrorCode.BAD_REQUEST);
  });
});

// ── NotFoundError ──────────────────────────────────────────────────────────

describe('NotFoundError', () => {
  it('has statusCode 404', () => {
    expect(new NotFoundError('Restaurant').statusCode).toBe(404);
  });

  it('has code NOT_FOUND', () => {
    expect(new NotFoundError('Restaurant').code).toBe(ErrorCode.NOT_FOUND);
  });

  it('includes the identifier in the message when provided', () => {
    const err = new NotFoundError('Restaurant', 42);
    expect(err.message).toContain('42');
  });

  it('does not include "id:" in message when identifier is omitted', () => {
    const err = new NotFoundError('Restaurant');
    expect(err.message).not.toContain('id:');
  });
});

// ── RateLimitError ─────────────────────────────────────────────────────────

describe('RateLimitError', () => {
  it('has statusCode 429', () => {
    expect(new RateLimitError().statusCode).toBe(429);
  });

  it('has code RATE_LIMIT_EXCEEDED', () => {
    expect(new RateLimitError().code).toBe(ErrorCode.RATE_LIMIT_EXCEEDED);
  });

  it('uses the default message when none provided', () => {
    const err = new RateLimitError();
    expect(err.message).toContain('Too many requests');
  });
});

// ── InternalError ──────────────────────────────────────────────────────────

describe('InternalError', () => {
  it('has statusCode 500', () => {
    expect(new InternalError().statusCode).toBe(500);
  });

  it('is NOT operational', () => {
    expect(new InternalError().isOperational).toBe(false);
  });

  it('appends cause stack when cause is an Error', () => {
    const cause = new Error('root cause');
    const err = new InternalError('wrapper', cause);
    expect(err.stack).toContain('Caused by');
  });
});

// ── ConfigurationError ─────────────────────────────────────────────────────

describe('ConfigurationError', () => {
  it('has statusCode 500', () => {
    expect(new ConfigurationError('missing key').statusCode).toBe(500);
  });

  it('is NOT operational', () => {
    expect(new ConfigurationError('missing').isOperational).toBe(false);
  });
});

// ── toJSON ─────────────────────────────────────────────────────────────────

describe('AppError.toJSON()', () => {
  it('includes name, code, message, and statusCode', () => {
    const json = new NotFoundError('User', 1).toJSON();
    expect(json).toMatchObject({
      name: 'NotFoundError',
      code: ErrorCode.NOT_FOUND,
      statusCode: 404,
    });
    expect(typeof json.message).toBe('string');
  });
});

// ── isOperationalError ─────────────────────────────────────────────────────

describe('isOperationalError', () => {
  it('returns true for operational AppError subclasses', () => {
    expect(isOperationalError(new ValidationError('x'))).toBe(true);
    expect(isOperationalError(new NotFoundError('x'))).toBe(true);
  });

  it('returns false for non-operational errors', () => {
    expect(isOperationalError(new InternalError())).toBe(false);
    expect(isOperationalError(new ConfigurationError('x'))).toBe(false);
  });

  it('returns false for plain Error', () => {
    expect(isOperationalError(new Error('plain'))).toBe(false);
  });

  it('returns false for non-Error values', () => {
    expect(isOperationalError('a string')).toBe(false);
    expect(isOperationalError(null)).toBe(false);
  });
});

// ── toError ────────────────────────────────────────────────────────────────

describe('toError', () => {
  it('returns the same Error instance when given an Error', () => {
    const original = new Error('original');
    expect(toError(original)).toBe(original);
  });

  it('wraps a string into an Error', () => {
    const err = toError('something went wrong');
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe('something went wrong');
  });

  it('wraps null into an Error', () => {
    const err = toError(null);
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe('null');
  });
});
