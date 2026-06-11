/**
 * Environment variable validation.
 *
 * This module validates `process.env` at startup using Zod so the app fails
 * fast with a clear message when required variables are missing or malformed.
 * All environment access within the app should go through `getEnv()` — never
 * read `process.env` directly.
 *
 * Phase 8: Added `validateProductionEnv()` which enforces required variables
 * that are optional in development but mandatory in production.
 */

import { z } from 'zod';

// ── Schema ─────────────────────────────────────────────────────────────────

// Coerce empty strings to undefined so `VAR=` in .env files behaves like absence.
const optionalStr = z.preprocess(
  (v) => (v === '' ? undefined : v),
  z.string().min(1).optional(),
);

export const envSchema = z.object({
  // Runtime
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  // Application public URL
  NEXT_PUBLIC_APP_URL: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.string().url().optional(),
  ),

  // Phase 3+ — PostgreSQL
  DATABASE_URL: optionalStr,

  // Phase 5+ — Google Gemini
  GEMINI_API_KEY: optionalStr,
  GEMINI_MODEL: z.string().min(1).default('gemini-2.0-flash'),

  // Phase 6+ — Redis cache
  REDIS_URL: optionalStr,

  // Phase 8+ — Sentry error tracking
  SENTRY_DSN: optionalStr,
});

export type Env = z.infer<typeof envSchema>;

// ── Validation ─────────────────────────────────────────────────────────────

/**
 * Parses and validates a raw environment object.
 * Throws a descriptive error on failure — safe to call in tests with mock values.
 * Accepts `Record<string, string | undefined>` so partial objects can be used in tests.
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  • ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');

    throw new Error(`Invalid environment variables:\n${formatted}`);
  }

  return result.data;
}

// ── Singleton ──────────────────────────────────────────────────────────────

let _env: Env | null = null;

/**
 * Returns the validated environment singleton.
 * Lazily evaluated so tests can control `process.env` before first access.
 */
export function getEnv(): Env {
  if (!_env) {
    _env = parseEnv(process.env as Record<string, string | undefined>);
  }
  return _env;
}

/**
 * Resets the environment singleton. Intended for tests only.
 * @internal
 */
export function resetEnvCache(): void {
  _env = null;
}

// ── Production validation ──────────────────────────────────────────────────

/** Fields that are required in production but optional in development/test. */
const PRODUCTION_REQUIRED: Array<keyof Env> = ['DATABASE_URL'];

/**
 * Validates that all production-required environment variables are set.
 * Call this during app startup when NODE_ENV === 'production'.
 * Throws with a list of every missing variable so operators can fix them all at once.
 */
export function validateProductionEnv(env: Env): void {
  const missing = PRODUCTION_REQUIRED.filter((key) => !env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required production environment variables:\n` +
        missing.map((k) => `  • ${k}`).join('\n') +
        '\n\nSee .env.production.example for reference.',
    );
  }
}

/**
 * Returns a redacted copy of the env object safe for logging.
 * Secret values are replaced with '[REDACTED]'.
 */
export function redactEnv(env: Env): Record<string, string> {
  const SECRETS: Array<keyof Env> = ['GEMINI_API_KEY', 'DATABASE_URL', 'REDIS_URL', 'SENTRY_DSN'];

  const ALL_KEYS: Array<keyof Env> = [
    'NODE_ENV', 'NEXT_PUBLIC_APP_URL', 'DATABASE_URL',
    'GEMINI_API_KEY', 'GEMINI_MODEL', 'REDIS_URL', 'SENTRY_DSN',
  ];

  const result: Record<string, string> = {};

  for (const key of ALL_KEYS) {
    const value = env[key];
    if (SECRETS.includes(key) && value) {
      result[key] = '[REDACTED]';
    } else {
      result[key] = value === undefined || value === null ? '' : String(value);
    }
  }

  return result;
}
