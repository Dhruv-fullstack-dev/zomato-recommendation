/**
 * Tests for the database connection module.
 *
 * Strategy: mock pg.Pool so no real database is needed.
 * The singleton state is reset between tests via resetPoolForTest().
 */

import { Pool } from 'pg';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closePool, getPool, resetPoolForTest } from '@/database/connection';

vi.mock('pg', () => {
  const MockPool = vi.fn().mockImplementation(() => ({
    query: vi.fn().mockResolvedValue({ rows: [] }),
    end: vi.fn().mockResolvedValue(undefined),
    connect: vi.fn(),
  }));
  return { Pool: MockPool };
});

describe('database/connection', () => {
  beforeEach(() => {
    resetPoolForTest();
    vi.clearAllMocks();
  });

  afterEach(() => {
    resetPoolForTest();
  });

  describe('getPool()', () => {
    it('throws ConfigurationError when DATABASE_URL is not set', () => {
      delete process.env['DATABASE_URL'];
      expect(() => getPool()).toThrow(/DATABASE_URL/);
    });

    it('creates a Pool with the provided DATABASE_URL', () => {
      process.env['DATABASE_URL'] = 'postgresql://localhost:5432/test';
      const pool = getPool();
      expect(Pool).toHaveBeenCalledOnce();
      expect(pool).toBeDefined();
    });

    it('returns the same pool instance on repeated calls (singleton)', () => {
      process.env['DATABASE_URL'] = 'postgresql://localhost:5432/test';
      const p1 = getPool();
      const p2 = getPool();
      expect(p1).toBe(p2);
      expect(Pool).toHaveBeenCalledOnce();
    });

    it('passes connectionString from DATABASE_URL to Pool constructor', () => {
      const url = 'postgresql://user:pass@localhost:5432/mydb';
      process.env['DATABASE_URL'] = url;
      getPool();
      expect(Pool).toHaveBeenCalledWith(
        expect.objectContaining({ connectionString: url }),
      );
    });

    it('sets SSL when connection string mentions neon.tech', () => {
      process.env['DATABASE_URL'] = 'postgresql://user:pass@host.neon.tech/db';
      getPool();
      expect(Pool).toHaveBeenCalledWith(
        expect.objectContaining({ ssl: expect.objectContaining({ rejectUnauthorized: false }) }),
      );
    });
  });

  describe('closePool()', () => {
    it('calls pool.end() and resets the singleton', async () => {
      process.env['DATABASE_URL'] = 'postgresql://localhost:5432/test';
      const pool = getPool();
      await closePool();
      expect(pool.end).toHaveBeenCalledOnce();

      // After close, getPool() creates a new instance
      getPool();
      expect(Pool).toHaveBeenCalledTimes(2);
    });

    it('does nothing when pool was never created', async () => {
      await expect(closePool()).resolves.toBeUndefined();
    });
  });

  describe('resetPoolForTest()', () => {
    it('allows a fresh pool to be created after reset', () => {
      process.env['DATABASE_URL'] = 'postgresql://localhost:5432/test';
      getPool();
      resetPoolForTest();
      getPool();
      expect(Pool).toHaveBeenCalledTimes(2);
    });
  });
});
