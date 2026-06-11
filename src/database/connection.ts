/**
 * PostgreSQL connection pool.
 *
 * Lazy-initialised singleton — the pool is only created when `getPool()` is
 * first called. This means the module can be imported freely (e.g. in repos)
 * without establishing a connection at require-time, and tests can mock
 * `pg.Pool` before the first call.
 *
 * Pool configuration targets:
 *   max: 10 connections — adequate for a single Next.js serverless function
 *   idleTimeoutMillis: 30 s — reclaim idle connections on Neon's free tier
 *   connectionTimeoutMillis: 5 s — fail fast rather than hang under load
 */

import { Pool } from 'pg';

import { ConfigurationError } from '@/lib/errors';

let _pool: Pool | null = null;

/**
 * Returns the shared connection pool.
 * Throws `ConfigurationError` when DATABASE_URL is not set.
 */
export function getPool(): Pool {
  if (!_pool) {
    const url = process.env['DATABASE_URL'];
    if (!url) {
      throw new ConfigurationError(
        'DATABASE_URL is not configured. ' +
          'Set it in .env (locally) or in Vercel/environment settings for production.',
      );
    }
    _pool = createPool(url);
  }
  return _pool;
}

/**
 * Creates a new Pool with standard configuration.
 * Exported for use in the migration runner and tests that need an isolated pool.
 */
export function createPool(connectionString: string): Pool {
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ssl:
      connectionString.includes('neon.tech') || connectionString.includes('sslmode=require')
        ? { rejectUnauthorized: false }
        : false,
  });
}

/**
 * Gracefully closes the shared pool and resets the singleton.
 * Call during graceful shutdown or in test teardown.
 */
export async function closePool(): Promise<void> {
  if (_pool) {
    await _pool.end();
    _pool = null;
  }
}

/**
 * Resets the pool singleton without closing it.
 * Use in tests to force re-initialisation with a fresh mock.
 * @internal
 */
export function resetPoolForTest(): void {
  _pool = null;
}
