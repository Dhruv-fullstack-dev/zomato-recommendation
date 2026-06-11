/**
 * Migration runner.
 *
 * Reads .sql files from the migrations directory in alphabetical order,
 * tracks which ones have already been applied in the `schema_migrations` table,
 * and runs only the new ones inside a single transaction per migration.
 *
 * This file is intentionally framework-free — it runs via `tsx` as a CLI
 * script and also imports cleanly in tests via dependency injection.
 */

import * as fs from 'fs/promises';
import * as path from 'path';

import type { Pool, PoolClient } from 'pg';

export interface MigrationFile {
  name: string;
  filePath: string;
}

export interface MigrationRecord {
  name: string;
  applied_at: Date;
}

export interface RunResult {
  applied: string[];
  skipped: string[];
}

const MIGRATIONS_DIR = path.resolve(__dirname);

export class MigrationRunner {
  constructor(private readonly pool: Pool) {}

  /** Creates the schema_migrations tracking table if it doesn't exist. */
  async ensureMigrationsTable(client: PoolClient): Promise<void> {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name       TEXT        PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
  }

  /** Lists all .sql UP migration files sorted by name (ascending). */
  async listMigrationFiles(): Promise<MigrationFile[]> {
    const entries = await fs.readdir(MIGRATIONS_DIR);
    return entries
      .filter((f) => f.endsWith('.sql') && !f.endsWith('.down.sql'))
      .sort()
      .map((name) => ({ name, filePath: path.join(MIGRATIONS_DIR, name) }));
  }

  /** Returns migration names that have already been applied. */
  async getAppliedMigrations(client: PoolClient): Promise<Set<string>> {
    const result = await client.query<MigrationRecord>(
      'SELECT name FROM schema_migrations ORDER BY name',
    );
    return new Set(result.rows.map((r) => r.name));
  }

  /**
   * Runs all pending migrations, each in its own transaction.
   * Prints progress to stdout.
   */
  async runAll(): Promise<RunResult> {
    const client = await this.pool.connect();
    const applied: string[] = [];
    const skipped: string[] = [];

    try {
      await client.query('BEGIN');
      await this.ensureMigrationsTable(client);
      await client.query('COMMIT');

      const files = await this.listMigrationFiles();
      const already = await this.getAppliedMigrations(client);

      for (const file of files) {
        if (already.has(file.name)) {
          skipped.push(file.name);
          console.log(`  skip  ${file.name}`);
          continue;
        }

        const sql = await fs.readFile(file.filePath, 'utf-8');

        await client.query('BEGIN');
        try {
          await client.query(sql);
          await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file.name]);
          await client.query('COMMIT');
          applied.push(file.name);
          console.log(`  apply ${file.name}`);
        } catch (err) {
          await client.query('ROLLBACK');
          throw new Error(`Migration ${file.name} failed: ${String(err)}`);
        }
      }
    } finally {
      client.release();
    }

    return { applied, skipped };
  }

  /**
   * Rolls back the most recently applied migration.
   * Looks for a matching `.down.sql` file alongside the up migration.
   */
  async rollbackLast(): Promise<string | null> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');
      await this.ensureMigrationsTable(client);
      await client.query('COMMIT');

      const result = await client.query<MigrationRecord>(
        'SELECT name FROM schema_migrations ORDER BY applied_at DESC LIMIT 1',
      );

      if (result.rows.length === 0) {
        console.log('  no migrations to roll back');
        return null;
      }

      const lastName = result.rows[0]!.name;
      const baseName = lastName.replace(/\.sql$/, '');
      const downPath = path.join(MIGRATIONS_DIR, `${baseName}.down.sql`);

      let downSql: string;
      try {
        downSql = await fs.readFile(downPath, 'utf-8');
      } catch {
        throw new Error(
          `No rollback file found for migration "${lastName}". Expected: ${downPath}`,
        );
      }

      await client.query('BEGIN');
      try {
        await client.query(downSql);
        await client.query('DELETE FROM schema_migrations WHERE name = $1', [lastName]);
        await client.query('COMMIT');
        console.log(`  rollback ${lastName}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Rollback of ${lastName} failed: ${String(err)}`);
      }

      return lastName;
    } finally {
      client.release();
    }
  }

  /** Returns all applied migrations in order. */
  async status(): Promise<MigrationRecord[]> {
    const client = await this.pool.connect();
    try {
      await this.ensureMigrationsTable(client);
      const result = await client.query<MigrationRecord>(
        'SELECT name, applied_at FROM schema_migrations ORDER BY name',
      );
      return result.rows;
    } finally {
      client.release();
    }
  }
}
