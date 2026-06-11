/**
 * Base repository.
 *
 * Provides a thin wrapper around the pg Pool so that every repository
 * can run queries and obtain transactions without duplicating boilerplate.
 *
 * Subclasses receive the pool via constructor injection so that tests can
 * pass a mock pool without touching the global singleton.
 */

import type { Pool, PoolClient } from 'pg';

/** Minimal query result shape used by repository methods. */
export interface QueryRows<T> {
  rows: T[];
  rowCount: number | null;
}

export abstract class BaseRepository {
  constructor(protected readonly pool: Pool) {}

  /** Runs a query and returns rows typed as T. Avoids pg's QueryResultRow constraint. */
  protected async query<T>(
    sql: string,
    params?: unknown[],
  ): Promise<QueryRows<T>> {
    const result = await this.pool.query(sql, params);
    return result as unknown as QueryRows<T>;
  }

  /** Runs a callback inside a transaction, rolling back on any error. */
  protected async withTransaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
