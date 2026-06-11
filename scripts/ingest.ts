/**
 * CLI entry-point for the dataset ingestion pipeline.
 *
 * Usage:
 *   npm run ingest                          # uses fixture dataset
 *   npm run ingest -- --input path/to.csv   # explicit file
 *   npm run ingest -- --dry-run             # skip writing output
 *
 * Environment:
 *   INGEST_INPUT   override default input path
 *   INGEST_OUTPUT  override default output dir
 *   INGEST_REPORT  override default report dir
 */

import path from 'path';

import { DatasetPipeline } from '../src/ingestion/transformers/pipeline';

// ── Argument parsing (no external library — keep the script self-contained) ──

function parseArgs(argv: string[]): {
  input: string | null;
  outputDir: string;
  reportDir: string;
  dryRun: boolean;
} {
  const args: Record<string, string | boolean> = {};
  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];
    if (arg === '--input' && argv[i + 1]) {
      args['input'] = argv[++i];
    } else if (arg === '--output' && argv[i + 1]) {
      args['output'] = argv[++i];
    } else if (arg === '--report' && argv[i + 1]) {
      args['report'] = argv[++i];
    } else if (arg === '--dry-run') {
      args['dryRun'] = true;
    }
    i++;
  }

  const root = path.resolve(__dirname, '..');

  return {
    input: (args['input'] as string | undefined) ?? process.env['INGEST_INPUT'] ?? null,
    outputDir:
      (args['output'] as string | undefined) ??
      process.env['INGEST_OUTPUT'] ??
      path.join(root, 'data', 'processed'),
    reportDir:
      (args['report'] as string | undefined) ??
      process.env['INGEST_REPORT'] ??
      path.join(root, 'data', 'reports'),
    dryRun: (args['dryRun'] as boolean | undefined) ?? false,
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function resolveInputPath(input: string | null): string {
  if (input) return path.resolve(input);

  // Fall back to fixture dataset so CI always has data to process
  const fixture = path.resolve(__dirname, '../src/ingestion/fixtures/sample-dataset.json');
  console.log(`[ingest] No --input provided. Using fixture: ${fixture}`);
  return fixture;
}

function formatDuration(ms: number): string {
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(2)}s`;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const opts = parseArgs(argv);

  const inputPath = resolveInputPath(opts.input);
  const pipeline = new DatasetPipeline();

  console.log('');
  console.log('┌─────────────────────────────────────────────┐');
  console.log('│  Zomato AI — Dataset Ingestion Pipeline      │');
  console.log('└─────────────────────────────────────────────┘');
  console.log('');
  console.log(`  Input  : ${inputPath}`);
  console.log(`  Output : ${opts.outputDir}`);
  console.log(`  Report : ${opts.reportDir}`);
  console.log(`  Dry-run: ${opts.dryRun}`);
  console.log('');

  const result = await pipeline.run({
    inputPath,
    outputDir: opts.outputDir,
    reportDir: opts.reportDir,
    dryRun: opts.dryRun,
  });

  const { loadStats, validationStats, dedupStats, exportStats, report, durationMs } = result;

  console.log('✓  Load');
  console.log(`     Records loaded  : ${loadStats.totalRecords}`);
  console.log(`     Format          : ${loadStats.format}`);
  console.log('');
  console.log('✓  Validate');
  console.log(`     Valid           : ${validationStats.valid}`);
  console.log(`     Invalid         : ${validationStats.invalid}`);
  console.log('');
  console.log('✓  Deduplicate');
  console.log(`     Before          : ${dedupStats.beforeDedup}`);
  console.log(`     After           : ${dedupStats.afterDedup}`);
  console.log(`     Removed         : ${dedupStats.duplicatesRemoved}`);
  console.log('');
  console.log('✓  Report');
  console.log(`     Average rating  : ${report.average_rating ?? 'N/A'}`);
  console.log(`     Missing ratings : ${report.missing_ratings}`);
  console.log(`     Missing costs   : ${report.missing_costs}`);
  console.log('');

  if (exportStats) {
    console.log('✓  Export');
    console.log(`     Cleaned JSON    : ${exportStats.cleanedPath}`);
    console.log(`     Normalized JSON : ${exportStats.normalizedPath}`);
    console.log(`     Report JSON     : ${exportStats.reportJsonPath}`);
    console.log(`     Report Markdown : ${exportStats.reportMarkdownPath}`);
    console.log('');
  } else {
    console.log('  (dry-run — output files not written)');
    console.log('');
  }

  console.log(`  Duration: ${formatDuration(durationMs)}`);
  console.log('');
  console.log('Done.');
  console.log('');
}

main().catch((err: unknown) => {
  console.error('[ingest] Fatal error:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
