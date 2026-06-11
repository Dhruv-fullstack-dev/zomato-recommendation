/**
 * Unit tests — environment and application configuration.
 *
 * These tests verify that:
 *   - `parseEnv` correctly validates and rejects environment values
 *   - `getEnv` returns a stable singleton
 *   - `resetEnvCache` allows re-evaluation (used across tests to isolate state)
 *   - App config constants are correct and helpers behave as expected
 */

import { afterEach, describe, expect, it } from 'vitest';

import {
  APP_NAME,
  APP_PHASE,
  APP_VERSION,
  isDevelopment,
  isProduction,
  isTest,
} from '@/config/app.config';
import { getEnv, parseEnv, resetEnvCache } from '@/config/env';

// ── parseEnv ───────────────────────────────────────────────────────────────

describe('parseEnv', () => {
  it('accepts a minimal valid environment', () => {
    const env = parseEnv({ NODE_ENV: 'development' });
    expect(env.NODE_ENV).toBe('development');
  });

  it('defaults NODE_ENV to "development" when omitted', () => {
    const env = parseEnv({});
    expect(env.NODE_ENV).toBe('development');
  });

  it('accepts all three NODE_ENV values', () => {
    const envValues = ['development', 'test', 'production'] as const;
    for (const value of envValues) {
      const env = parseEnv({ NODE_ENV: value });
      expect(env.NODE_ENV).toBe(value);
    }
  });

  it('rejects an unknown NODE_ENV value', () => {
    expect(() => parseEnv({ NODE_ENV: 'staging' })).toThrow('Invalid environment variables');
  });

  it('rejects a malformed NEXT_PUBLIC_APP_URL', () => {
    expect(() => parseEnv({ NEXT_PUBLIC_APP_URL: 'not-a-url' })).toThrow(
      'Invalid environment variables',
    );
  });

  it('accepts a valid NEXT_PUBLIC_APP_URL', () => {
    const env = parseEnv({ NEXT_PUBLIC_APP_URL: 'http://localhost:3000' });
    expect(env.NEXT_PUBLIC_APP_URL).toBe('http://localhost:3000');
  });

  it('treats optional variables as undefined when absent', () => {
    const env = parseEnv({});
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.GEMINI_API_KEY).toBeUndefined();
    expect(env.REDIS_URL).toBeUndefined();
    expect(env.SENTRY_DSN).toBeUndefined();
  });
});

// ── getEnv / resetEnvCache ─────────────────────────────────────────────────

describe('getEnv', () => {
  afterEach(() => {
    resetEnvCache();
  });

  it('returns the same object on repeated calls (singleton)', () => {
    const first = getEnv();
    const second = getEnv();
    expect(first).toBe(second);
  });

  it('re-evaluates after resetEnvCache', () => {
    const first = getEnv();
    resetEnvCache();
    const second = getEnv();
    // Different object reference but same shape
    expect(first).not.toBe(second);
    expect(first.NODE_ENV).toBe(second.NODE_ENV);
  });
});

// ── App config constants ───────────────────────────────────────────────────

describe('app.config constants', () => {
  it('exposes correct APP_NAME', () => {
    expect(APP_NAME).toBe('Zomato AI Recommendation Platform');
  });

  it('exposes correct APP_VERSION', () => {
    expect(APP_VERSION).toBe('0.1.0');
  });

  it('exposes correct APP_PHASE', () => {
    expect(APP_PHASE).toBe('phase-8-deployment');
  });
});

// ── Runtime helpers ────────────────────────────────────────────────────────

describe('runtime helpers', () => {
  afterEach(() => {
    resetEnvCache();
  });

  it('isTest() returns true in the test environment', () => {
    // Vitest sets NODE_ENV=test
    expect(isTest()).toBe(true);
  });

  it('isDevelopment() returns false in the test environment', () => {
    expect(isDevelopment()).toBe(false);
  });

  it('isProduction() returns false in the test environment', () => {
    expect(isProduction()).toBe(false);
  });
});
