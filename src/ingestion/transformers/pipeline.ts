/**
 * DatasetPipeline — orchestrates the full ingestion flow.
 *
 * Stages (in order):
 *   1. Load        — read CSV or JSON file
 *   2. Validate    — Zod schema validation, collect valid/invalid sets
 *   3. Clean       — type coercion and field normalisation
 *   4. Deduplicate — name+location keyed deduplication
 *   5. Normalize   — add UUID + ingested_at
 *   6. Report      — compute DataQualityReport
 *   7. Export      — write output files (unless dryRun)
 */

import fs from 'fs/promises';
import path from 'path';

import { RecordCleaner } from '../cleaners/record.cleaner';
import { Deduplicator } from '../deduplicators/deduplicator';
import { loadDataset } from '../loaders/dataset.loader';
import { RestaurantNormalizer } from '../normalizers/restaurant.normalizer';
import { buildReport, reportToJson, reportToMarkdown } from '../reports/quality.report';
import { DatasetValidator } from '../validators/dataset.validator';

import type {
  DedupStats,
  ExportStats,
  LoadStats,
  PipelineOptions,
  PipelineResult,
  ValidationStats,
} from '../types/pipeline.types';

export class DatasetPipeline {
  private readonly cleaner = new RecordCleaner();
  private readonly validator = new DatasetValidator();
  private readonly deduplicator = new Deduplicator();

  async run(options: PipelineOptions): Promise<PipelineResult> {
    const startMs = Date.now();
    const { inputPath, outputDir, reportDir, dryRun = false } = options;

    // ── 1. Load ───────────────────────────────────────────────────────────
    const loadResult = await loadDataset(inputPath);
    const loadStats: LoadStats = {
      totalRecords: loadResult.recordCount,
      source: loadResult.sourceFile,
      format: loadResult.format,
    };

    // ── 2. Validate ───────────────────────────────────────────────────────
    const { valid: validRaw, invalid, total } = this.validator.validate(loadResult.records);
    const validationStats: ValidationStats = {
      valid: validRaw.length,
      invalid: invalid.length,
      errors: invalid,
    };
    void total; // total = valid + invalid; kept in validate() return for callers

    // ── 3. Clean ──────────────────────────────────────────────────────────
    const cleaned = this.cleaner.cleanAll(validRaw);

    // ── 4. Deduplicate ────────────────────────────────────────────────────
    const dedupResult = this.deduplicator.deduplicate(cleaned);
    const dedupStats: DedupStats = {
      beforeDedup: cleaned.length,
      afterDedup: dedupResult.unique.length,
      duplicatesFound: dedupResult.duplicatesRemoved,
      duplicatesRemoved: dedupResult.duplicatesRemoved,
    };

    // ── 5. Normalize ──────────────────────────────────────────────────────
    const normalizer = new RestaurantNormalizer();
    const normalized = normalizer.normalizeAll(dedupResult.unique);

    // ── 6. Report ─────────────────────────────────────────────────────────
    const report = buildReport({
      sourceFile: loadResult.sourceFile,
      totalRecords: loadResult.recordCount,
      validRecords: validRaw.length,
      invalidRecords: invalid.length,
      duplicateRecords: dedupResult.duplicatesRemoved,
      records: normalized,
      validationErrors: invalid,
    });

    // ── 7. Export ─────────────────────────────────────────────────────────
    let exportStats: ExportStats | null = null;

    if (!dryRun) {
      await fs.mkdir(outputDir, { recursive: true });
      await fs.mkdir(reportDir, { recursive: true });

      const cleanedPath = path.join(outputDir, 'restaurants.cleaned.json');
      const normalizedPath = path.join(outputDir, 'restaurants.normalized.json');
      const reportJsonPath = path.join(reportDir, 'data-quality-report.json');
      const reportMarkdownPath = path.join(reportDir, 'data-quality-report.md');

      await Promise.all([
        fs.writeFile(cleanedPath, JSON.stringify(cleaned, null, 2), 'utf-8'),
        fs.writeFile(normalizedPath, JSON.stringify(normalized, null, 2), 'utf-8'),
        fs.writeFile(reportJsonPath, reportToJson(report), 'utf-8'),
        fs.writeFile(reportMarkdownPath, reportToMarkdown(report), 'utf-8'),
      ]);

      exportStats = { cleanedPath, normalizedPath, reportJsonPath, reportMarkdownPath };
    }

    return {
      records: normalized,
      report,
      loadStats,
      validationStats,
      dedupStats,
      exportStats,
      durationMs: Date.now() - startMs,
    };
  }
}
