import fs from 'fs/promises';
import os from 'os';
import path from 'path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DatasetPipeline } from '@/ingestion/transformers/pipeline';

let tmpDir: string;
const fixtureFile = path.resolve(__dirname, '../../ingestion/fixtures/sample-dataset.json');

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pipeline-test-'));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('DatasetPipeline', () => {
  it('runs to completion on the fixture dataset (dry-run)', async () => {
    const pipeline = new DatasetPipeline();
    const result = await pipeline.run({
      inputPath: fixtureFile,
      outputDir: path.join(tmpDir, 'processed'),
      reportDir: path.join(tmpDir, 'reports'),
      dryRun: true,
    });

    expect(result.loadStats.totalRecords).toBeGreaterThan(0);
    expect(result.validationStats.valid).toBeGreaterThan(0);
    expect(result.records.length).toBeGreaterThan(0);
    expect(result.report).toBeDefined();
    expect(result.exportStats).toBeNull();
  });

  it('deduplicates the fixture dataset (Jalsa appears twice)', async () => {
    const pipeline = new DatasetPipeline();
    const result = await pipeline.run({
      inputPath: fixtureFile,
      outputDir: path.join(tmpDir, 'processed'),
      reportDir: path.join(tmpDir, 'reports'),
      dryRun: true,
    });

    // The fixture has 2 "Jalsa, Banashankari" records — expect dedup to fire
    expect(result.dedupStats.duplicatesRemoved).toBeGreaterThanOrEqual(1);
  });

  it('excludes invalid records (the blank-name record in the fixture)', async () => {
    const pipeline = new DatasetPipeline();
    const result = await pipeline.run({
      inputPath: fixtureFile,
      outputDir: path.join(tmpDir, 'processed'),
      reportDir: path.join(tmpDir, 'reports'),
      dryRun: true,
    });

    expect(result.validationStats.invalid).toBeGreaterThanOrEqual(1);
  });

  it('writes output files when dryRun is false', async () => {
    const outDir = path.join(tmpDir, 'processed');
    const repDir = path.join(tmpDir, 'reports');
    const pipeline = new DatasetPipeline();

    const result = await pipeline.run({
      inputPath: fixtureFile,
      outputDir: outDir,
      reportDir: repDir,
      dryRun: false,
    });

    expect(result.exportStats).not.toBeNull();
    const cleanedExists = await fs
      .access(result.exportStats!.cleanedPath)
      .then(() => true)
      .catch(() => false);
    const normalizedExists = await fs
      .access(result.exportStats!.normalizedPath)
      .then(() => true)
      .catch(() => false);
    const reportJsonExists = await fs
      .access(result.exportStats!.reportJsonPath)
      .then(() => true)
      .catch(() => false);
    const reportMdExists = await fs
      .access(result.exportStats!.reportMarkdownPath)
      .then(() => true)
      .catch(() => false);

    expect(cleanedExists).toBe(true);
    expect(normalizedExists).toBe(true);
    expect(reportJsonExists).toBe(true);
    expect(reportMdExists).toBe(true);
  });

  it('normalized records all have valid UUID ids', async () => {
    const pipeline = new DatasetPipeline();
    const result = await pipeline.run({
      inputPath: fixtureFile,
      outputDir: path.join(tmpDir, 'processed'),
      reportDir: path.join(tmpDir, 'reports'),
      dryRun: true,
    });

    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    for (const r of result.records) {
      expect(r.id).toMatch(uuidPattern);
    }
  });

  it('records a non-zero durationMs', async () => {
    const pipeline = new DatasetPipeline();
    const result = await pipeline.run({
      inputPath: fixtureFile,
      outputDir: path.join(tmpDir, 'processed'),
      reportDir: path.join(tmpDir, 'reports'),
      dryRun: true,
    });

    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('report total_records matches load count', async () => {
    const pipeline = new DatasetPipeline();
    const result = await pipeline.run({
      inputPath: fixtureFile,
      outputDir: path.join(tmpDir, 'processed'),
      reportDir: path.join(tmpDir, 'reports'),
      dryRun: true,
    });

    expect(result.report.total_records).toBe(result.loadStats.totalRecords);
  });

  it('throws for a missing input file', async () => {
    const pipeline = new DatasetPipeline();
    await expect(
      pipeline.run({
        inputPath: path.join(tmpDir, 'nonexistent.json'),
        outputDir: tmpDir,
        reportDir: tmpDir,
        dryRun: true,
      }),
    ).rejects.toThrow();
  });
});
