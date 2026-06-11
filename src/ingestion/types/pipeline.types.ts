/**
 * Types for pipeline options, intermediate state, and final results.
 */

import type { RestaurantNormalized } from './processed.types';
import type { RawValidationError } from './raw.types';
import type { DataQualityReport } from './report.types';

// ── Options ────────────────────────────────────────────────────────────────

export interface PipelineOptions {
  /** Path to the input file (CSV or JSON). */
  inputPath: string;

  /** Directory where cleaned/normalised JSON files are written. */
  outputDir: string;

  /** Directory where quality reports are written. */
  reportDir: string;

  /** If true, skip writing output files (useful for tests). */
  dryRun?: boolean;
}

// ── Stage stats ────────────────────────────────────────────────────────────

export interface LoadStats {
  totalRecords: number;
  source: string;
  format: 'csv' | 'json' | 'fixture';
}

export interface ValidationStats {
  valid: number;
  invalid: number;
  errors: RawValidationError[];
}

export interface DedupStats {
  beforeDedup: number;
  afterDedup: number;
  duplicatesFound: number;
  duplicatesRemoved: number;
}

export interface ExportStats {
  cleanedPath: string;
  normalizedPath: string;
  reportJsonPath: string;
  reportMarkdownPath: string;
}

// ── Final result ───────────────────────────────────────────────────────────

export interface PipelineResult {
  records: RestaurantNormalized[];
  report: DataQualityReport;
  loadStats: LoadStats;
  validationStats: ValidationStats;
  dedupStats: DedupStats;
  exportStats: ExportStats | null;
  durationMs: number;
}
