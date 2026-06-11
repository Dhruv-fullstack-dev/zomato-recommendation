/**
 * Tests for the MigrationRunner class.
 *
 * vi.mock is hoisted by Vitest regardless of where it appears in the file,
 * so we can safely import fs/promises at the top and still have it mocked.
 */

import * as fsPromises from 'fs/promises';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MigrationRunner } from '@/database/migrations/runner';

import type { Pool, PoolClient, QueryResult } from 'pg';

// Vitest hoists vi.mock calls before imports — fs/promises is mocked globally.
vi.mock('fs/promises', () => ({
  readdir: vi.fn(),
  readFile: vi.fn(),
}));

// ────── helpers ──────

type MockFn = ReturnType<typeof vi.fn>;

/** Creates a PoolClient with a controllable query mock. */
function makeClient(): PoolClient & { query: MockFn } {
  return {
    query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 } as unknown as QueryResult),
    release: vi.fn(),
  } as unknown as PoolClient & { query: MockFn };
}

function makePool(client: PoolClient): Pool {
  return {
    connect: vi.fn().mockResolvedValue(client),
    query: vi.fn(),
    end: vi.fn(),
  } as unknown as Pool;
}

// ────── tests ──────

describe('MigrationRunner', () => {
  let client: ReturnType<typeof makeClient>;
  let pool: Pool;
  let runner: MigrationRunner;

  beforeEach(() => {
    vi.clearAllMocks();
    client = makeClient();
    pool = makePool(client);
    runner = new MigrationRunner(pool);
  });

  // ── ensureMigrationsTable ──────────────────────────────────────────────────

  describe('ensureMigrationsTable()', () => {
    it('creates the schema_migrations table', async () => {
      await runner.ensureMigrationsTable(client);
      expect(client.query).toHaveBeenCalledWith(
        expect.stringContaining('CREATE TABLE IF NOT EXISTS schema_migrations'),
      );
    });
  });

  // ── listMigrationFiles ─────────────────────────────────────────────────────

  describe('listMigrationFiles()', () => {
    it('returns only .sql files that do not end in .down.sql', async () => {
      vi.mocked(fsPromises.readdir).mockResolvedValueOnce(
        ['001_initial_schema.sql', '001_initial_schema.down.sql', 'runner.ts'] as never,
      );
      const files = await runner.listMigrationFiles();
      expect(files).toHaveLength(1);
      expect(files[0]?.name).toBe('001_initial_schema.sql');
    });

    it('sorts files alphabetically', async () => {
      vi.mocked(fsPromises.readdir).mockResolvedValueOnce(
        ['003_c.sql', '001_a.sql', '002_b.sql'] as never,
      );
      const files = await runner.listMigrationFiles();
      expect(files.map((f) => f.name)).toEqual(['001_a.sql', '002_b.sql', '003_c.sql']);
    });
  });

  // ── getAppliedMigrations ───────────────────────────────────────────────────

  describe('getAppliedMigrations()', () => {
    it('returns a Set of applied migration names', async () => {
      client.query.mockResolvedValueOnce({
        rows: [{ name: '001_initial_schema.sql' }],
        rowCount: 1,
      } as unknown as QueryResult);
      const result = await runner.getAppliedMigrations(client);
      expect(result.has('001_initial_schema.sql')).toBe(true);
    });

    it('returns empty Set when no migrations applied', async () => {
      client.query.mockResolvedValueOnce({ rows: [], rowCount: 0 } as unknown as QueryResult);
      expect((await runner.getAppliedMigrations(client)).size).toBe(0);
    });
  });

  // ── runAll ─────────────────────────────────────────────────────────────────

  describe('runAll()', () => {
    it('applies pending migrations and returns applied list', async () => {
      vi.spyOn(runner, 'listMigrationFiles').mockResolvedValue([
        { name: '001_a.sql', filePath: '/fake/001_a.sql' },
      ]);
      vi.spyOn(runner, 'getAppliedMigrations').mockResolvedValue(new Set());
      vi.mocked(fsPromises.readFile).mockResolvedValueOnce('SELECT 1;' as never);
      client.query.mockResolvedValue({ rows: [], rowCount: 0 } as unknown as QueryResult);

      const result = await runner.runAll();
      expect(result.applied).toContain('001_a.sql');
      expect(result.skipped).toHaveLength(0);
    });

    it('skips already-applied migrations', async () => {
      vi.spyOn(runner, 'listMigrationFiles').mockResolvedValue([
        { name: '001_a.sql', filePath: '/fake/001_a.sql' },
      ]);
      vi.spyOn(runner, 'getAppliedMigrations').mockResolvedValue(new Set(['001_a.sql']));

      const result = await runner.runAll();
      expect(result.skipped).toContain('001_a.sql');
      expect(result.applied).toHaveLength(0);
    });

    it('rolls back transaction and rethrows on migration SQL failure', async () => {
      vi.spyOn(runner, 'listMigrationFiles').mockResolvedValue([
        { name: '001_a.sql', filePath: '/fake/001_a.sql' },
      ]);
      vi.spyOn(runner, 'getAppliedMigrations').mockResolvedValue(new Set());
      vi.mocked(fsPromises.readFile).mockResolvedValueOnce('INVALID SQL;' as never);

      client.query.mockImplementation(async (sql: unknown) => {
        if (typeof sql === 'string' && sql.includes('INVALID')) throw new Error('syntax error');
        return { rows: [], rowCount: 0 } as unknown as QueryResult;
      });

      await expect(runner.runAll()).rejects.toThrow('001_a.sql failed');
    });
  });

  // ── rollbackLast ───────────────────────────────────────────────────────────

  describe('rollbackLast()', () => {
    it('returns null when no migrations have been applied', async () => {
      client.query.mockResolvedValue({ rows: [], rowCount: 0 } as unknown as QueryResult);
      expect(await runner.rollbackLast()).toBeNull();
    });

    it('throws when no .down.sql file is found', async () => {
      client.query.mockResolvedValue({
        rows: [{ name: '001_initial_schema.sql', applied_at: new Date() }],
        rowCount: 1,
      } as unknown as QueryResult);
      vi.mocked(fsPromises.readFile).mockRejectedValueOnce(
        Object.assign(new Error('ENOENT'), { code: 'ENOENT' }),
      );

      await expect(runner.rollbackLast()).rejects.toThrow(/No rollback file/);
    });

    it('executes .down.sql and removes the migration record', async () => {
      client.query.mockImplementation(async (sql: unknown) => {
        if (typeof sql === 'string' && sql.includes('applied_at DESC')) {
          return {
            rows: [{ name: '001_initial_schema.sql', applied_at: new Date() }],
            rowCount: 1,
          } as unknown as QueryResult;
        }
        return { rows: [], rowCount: 0 } as unknown as QueryResult;
      });
      vi.mocked(fsPromises.readFile).mockResolvedValueOnce('DROP TABLE test;' as never);

      const name = await runner.rollbackLast();
      expect(name).toBe('001_initial_schema.sql');
      const calls = client.query.mock.calls.map((args: unknown[]) => args[0] as string);
      expect(calls.some((s) => s.includes('DELETE FROM schema_migrations'))).toBe(true);
    });

    it('rolls back transaction and rethrows when the down.sql fails', async () => {
      let callCount = 0;
      client.query.mockImplementation(async (sql: unknown) => {
        callCount++;
        if (typeof sql === 'string' && sql.includes('applied_at DESC')) {
          return {
            rows: [{ name: '001_initial_schema.sql', applied_at: new Date() }],
            rowCount: 1,
          } as unknown as QueryResult;
        }
        if (typeof sql === 'string' && sql === 'BEGIN') {
          return { rows: [], rowCount: 0 } as unknown as QueryResult;
        }
        // Fail on the down SQL execution (the readFile mock returns 'DROP TABLE test;')
        if (typeof sql === 'string' && sql.includes('DROP TABLE')) {
          throw new Error('permission denied');
        }
        return { rows: [], rowCount: 0 } as unknown as QueryResult;
      });
      vi.mocked(fsPromises.readFile).mockResolvedValueOnce('DROP TABLE test;' as never);

      await expect(runner.rollbackLast()).rejects.toThrow(/Rollback of .* failed/);
      const calls = client.query.mock.calls.map((args: unknown[]) => args[0] as string);
      expect(calls.some((s) => s === 'ROLLBACK')).toBe(true);
    });
  });

  // ── status ────────────────────────────────────────────────────────────────

  describe('status()', () => {
    it('returns an empty array when no migrations have been applied', async () => {
      client.query.mockResolvedValue({ rows: [], rowCount: 0 } as unknown as QueryResult);
      const result = await runner.status();
      expect(result).toEqual([]);
    });

    it('returns migration records in order', async () => {
      const rows = [
        { name: '001_a.sql', applied_at: new Date('2024-01-01') },
        { name: '002_b.sql', applied_at: new Date('2024-01-02') },
      ];
      client.query.mockImplementation(async (sql: unknown) => {
        if (typeof sql === 'string' && sql.includes('SELECT name')) {
          return { rows, rowCount: rows.length } as unknown as QueryResult;
        }
        return { rows: [], rowCount: 0 } as unknown as QueryResult;
      });

      const result = await runner.status();
      expect(result).toHaveLength(2);
      expect(result[0]?.name).toBe('001_a.sql');
      expect(result[1]?.name).toBe('002_b.sql');
    });

    it('releases the client even if the query throws', async () => {
      client.query.mockImplementation(async (sql: unknown) => {
        if (typeof sql === 'string' && sql.includes('SELECT name')) throw new Error('query error');
        return { rows: [], rowCount: 0 } as unknown as QueryResult;
      });

      await expect(runner.status()).rejects.toThrow('query error');
      expect(client.release).toHaveBeenCalled();
    });
  });
});
