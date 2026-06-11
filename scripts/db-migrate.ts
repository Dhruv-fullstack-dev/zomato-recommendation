/**
 * CLI: npm run db:migrate [-- --rollback]
 *
 * Connects using DATABASE_URL, ensures the schema_migrations table exists,
 * and runs any pending .sql migration files found in src/database/migrations/.
 * Pass --rollback to undo the last applied migration instead.
 */

import { createPool } from '@/database/connection';
import { MigrationRunner } from '@/database/migrations/runner';

async function main(): Promise<void> {
  const url = process.env['DATABASE_URL'];
  if (!url) {
    console.error('Error: DATABASE_URL environment variable is not set.');
    console.error('       Copy .env.example to .env and fill in your database URL.');
    process.exit(1);
  }

  const pool = createPool(url);
  const runner = new MigrationRunner(pool);

  const rollback = process.argv.includes('--rollback');

  try {
    if (rollback) {
      console.log('Rolling back last migration…');
      const name = await runner.rollbackLast();
      if (name) {
        console.log(`Done. Rolled back: ${name}`);
      }
    } else {
      console.log('Running pending migrations…');
      const { applied, skipped } = await runner.runAll();
      console.log(`Done. Applied: ${applied.length}, Skipped: ${skipped.length}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
