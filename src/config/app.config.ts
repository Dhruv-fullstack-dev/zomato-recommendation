/**
 * Centralized application configuration.
 *
 * All hard-coded constants and tuneable parameters live here. Values sourced
 * from environment variables are read through `getEnv()` so they remain
 * validated and type-safe. Config consumers should import from this module
 * rather than from `env.ts` directly.
 */

import { getEnv } from './env';

// ── Application metadata ───────────────────────────────────────────────────

export const APP_NAME = 'Zomato AI Recommendation Platform' as const;
export const APP_VERSION = '0.1.0' as const;
export const APP_PHASE = 'phase-8-deployment' as const;

// ── Runtime helpers ────────────────────────────────────────────────────────

export function isDevelopment(): boolean {
  return getEnv().NODE_ENV === 'development';
}

export function isTest(): boolean {
  return getEnv().NODE_ENV === 'test';
}

export function isProduction(): boolean {
  return getEnv().NODE_ENV === 'production';
}

// ── API configuration ──────────────────────────────────────────────────────

export const API_CONFIG = {
  /** Default timeout for external service calls (ms). */
  defaultTimeoutMs: 15_000,

  /** Maximum request body size accepted by Route Handlers. */
  maxBodySizeBytes: 4 * 1024, // 4 KB

  /** Rate-limit ceiling per IP per minute on the recommendation endpoint. */
  rateLimitPerMinute: 20,
} as const;

// ── Recommendation engine parameters (Phase 4–5 forward) ──────────────────

export const RECOMMENDATION_CONFIG = {
  /** Maximum candidates sent from the DB to the LLM ranking stage. */
  maxCandidatesForLlm: 20,

  /** Maximum raw matches returned by the hard-filter DB query. */
  maxHardFilterResults: 50,

  /** Number of final recommendations returned to the user. */
  defaultResultCount: 5,

  /** Cache TTL for a recommendation response (seconds). */
  cacheTtlSeconds: 900, // 15 minutes
} as const;

// ── Logging ────────────────────────────────────────────────────────────────

export const LOG_CONFIG = {
  /** Minimum log level emitted in production. */
  productionLevel: 'info' as const,

  /** Minimum log level emitted in development/test. */
  developmentLevel: 'debug' as const,
} as const;

// ── Circuit breaker configuration ─────────────────────────────────────────

export const CIRCUIT_BREAKER_CONFIG = {
  /** Number of consecutive failures before the breaker opens. */
  failureThreshold: 5,

  /** How long (ms) the breaker stays open before entering HALF_OPEN. */
  openTimeoutMs: 30_000,

  /** Number of consecutive successes in HALF_OPEN before closing again. */
  halfOpenSuccessThreshold: 2,
} as const;

// ── Retry policy ───────────────────────────────────────────────────────────

export const RETRY_CONFIG = {
  /** Maximum number of retries for transient external-service errors. */
  maxRetries: 2,

  /** Base delay (ms) for exponential back-off: delay = base * 2^attempt. */
  baseDelayMs: 500,
} as const;

// ── Public URL ─────────────────────────────────────────────────────────────

export function getAppUrl(): string {
  return getEnv().NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
}
