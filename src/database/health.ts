/**
 * Database health check.
 *
 * Used by the /api/health route to report database connectivity status.
 * Intentionally swallows all errors — a DB outage should not cause the health
 * endpoint itself to throw; it should return `connected: false` so monitoring
 * can distinguish "app down" from "app up but DB down".
 */

import { getPool } from './connection';

export interface DatabaseHealthResult {
  connected: boolean;
  latencyMs: number | null;
  error?: string;
}

/**
 * Pings the database with `SELECT 1` and reports connectivity + latency.
 * Never throws — returns `{ connected: false }` on any error.
 */
export async function checkDatabaseHealth(): Promise<DatabaseHealthResult> {
  try {
    const pool = getPool();
    const start = Date.now();
    await pool.query('SELECT 1');
    return { connected: true, latencyMs: Date.now() - start };
  } catch (err) {
    return {
      connected: false,
      latencyMs: null,
      error: err instanceof Error ? err.message : 'Unknown database error',
    };
  }
}
