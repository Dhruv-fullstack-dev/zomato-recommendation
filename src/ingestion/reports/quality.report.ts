/**
 * QualityReport — builds and serialises the DataQualityReport.
 *
 * Responsibilities:
 *  1. Compute all report fields from pipeline artefacts.
 *  2. Serialise to JSON.
 *  3. Render to human-readable Markdown.
 */

import type { RestaurantNormalized, RawValidationError } from '../types';
import type {
  DataQualityReport,
  FrequencyEntry,
  RatingBucket,
  ValidationErrorSummary,
} from '../types/report.types';

// ── Builder ───────────────────────────────────────────────────────────────────

export interface ReportInput {
  sourceFile: string;
  totalRecords: number;
  validRecords: number;
  invalidRecords: number;
  duplicateRecords: number;
  records: RestaurantNormalized[];
  validationErrors: RawValidationError[];
}

const PIPELINE_VERSION = '2.0.0';

/** Builds a DataQualityReport from pipeline artefacts. */
export function buildReport(input: ReportInput): DataQualityReport {
  const { records } = input;

  const missingRatings = records.filter((r) => r.rating === null).length;
  const missingCosts = records.filter((r) => r.cost_for_two === null && r.cost_min === null).length;
  const missingCuisines = records.filter((r) => r.cuisines.length === 0).length;

  const ratingsPresent = records.filter((r) => r.rating !== null);
  const averageRating =
    ratingsPresent.length > 0
      ? Math.round(
          (ratingsPresent.reduce((sum, r) => sum + r.rating!, 0) / ratingsPresent.length) * 100,
        ) / 100
      : null;

  return {
    pipeline_version: PIPELINE_VERSION,
    generated_at: new Date().toISOString(),
    source_file: input.sourceFile,

    total_records: input.totalRecords,
    valid_records: input.validRecords,
    invalid_records: input.invalidRecords,
    duplicate_records: input.duplicateRecords,
    records_after_deduplication: records.length,

    missing_ratings: missingRatings,
    missing_costs: missingCosts,
    missing_cuisines: missingCuisines,
    average_rating: averageRating,

    rating_distribution: buildRatingDistribution(records),
    top_locations: buildTopN(
      records.map((r) => r.location),
      10,
    ),
    top_cuisines: buildTopN(
      records.flatMap((r) => r.cuisines),
      10,
    ),

    validation_errors: input.validationErrors.slice(0, 50).map(
      (e): ValidationErrorSummary => ({
        recordIndex: e.recordIndex,
        name: (e.record as { name?: string }).name,
        errors: e.errors,
      }),
    ),
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildRatingDistribution(records: RestaurantNormalized[]): RatingBucket[] {
  const buckets: Array<{ label: string; count: number }> = [
    { label: '1.0–1.9', count: 0 },
    { label: '2.0–2.9', count: 0 },
    { label: '3.0–3.5', count: 0 },
    { label: '3.6–4.0', count: 0 },
    { label: '4.1–4.5', count: 0 },
    { label: '4.6–5.0', count: 0 },
    { label: 'unrated', count: 0 },
  ];

  for (const r of records) {
    if (r.rating === null) {
      buckets[6].count++;
    } else if (r.rating < 2.0) {
      buckets[0].count++;
    } else if (r.rating < 3.0) {
      buckets[1].count++;
    } else if (r.rating <= 3.5) {
      buckets[2].count++;
    } else if (r.rating <= 4.0) {
      buckets[3].count++;
    } else if (r.rating <= 4.5) {
      buckets[4].count++;
    } else {
      buckets[5].count++;
    }
  }

  const total = records.length;
  return buckets.map((b) => ({
    label: b.label,
    count: b.count,
    percentage: total > 0 ? Math.round((b.count / total) * 10000) / 100 : 0,
  }));
}

function buildTopN(values: string[], n: number): FrequencyEntry[] {
  const freq = new Map<string, number>();
  for (const v of values) {
    if (v) freq.set(v, (freq.get(v) ?? 0) + 1);
  }
  const total = values.filter((v) => v).length;
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([value, count]) => ({
      value,
      count,
      percentage: total > 0 ? Math.round((count / total) * 10000) / 100 : 0,
    }));
}

// ── Serialisers ───────────────────────────────────────────────────────────────

/** Converts a report to a formatted JSON string. */
export function reportToJson(report: DataQualityReport): string {
  return JSON.stringify(report, null, 2);
}

/** Converts a report to a Markdown document. */
export function reportToMarkdown(report: DataQualityReport): string {
  const pct = (n: number, total: number) =>
    total > 0 ? `${((n / total) * 100).toFixed(1)}%` : '0%';

  const lines: string[] = [
    '# Data Quality Report',
    '',
    `**Pipeline Version:** ${report.pipeline_version}  `,
    `**Generated At:** ${report.generated_at}  `,
    `**Source File:** \`${report.source_file}\``,
    '',
    '## Record Counts',
    '',
    `| Metric | Count |`,
    `|--------|-------|`,
    `| Total records loaded | ${report.total_records} |`,
    `| Valid records | ${report.valid_records} (${pct(report.valid_records, report.total_records)}) |`,
    `| Invalid records | ${report.invalid_records} (${pct(report.invalid_records, report.total_records)}) |`,
    `| Duplicate records removed | ${report.duplicate_records} |`,
    `| Records after deduplication | ${report.records_after_deduplication} |`,
    '',
    '## Field Completeness',
    '',
    `| Field | Missing | Coverage |`,
    `|-------|---------|----------|`,
    `| Rating | ${report.missing_ratings} | ${pct(report.records_after_deduplication - report.missing_ratings, report.records_after_deduplication)} |`,
    `| Cost | ${report.missing_costs} | ${pct(report.records_after_deduplication - report.missing_costs, report.records_after_deduplication)} |`,
    `| Cuisines | ${report.missing_cuisines} | ${pct(report.records_after_deduplication - report.missing_cuisines, report.records_after_deduplication)} |`,
    '',
    `**Average Rating:** ${report.average_rating ?? 'N/A'}`,
    '',
    '## Rating Distribution',
    '',
    `| Range | Count | % |`,
    `|-------|-------|---|`,
    ...report.rating_distribution.map((b) => `| ${b.label} | ${b.count} | ${b.percentage}% |`),
    '',
    '## Top 10 Locations',
    '',
    `| Location | Count |`,
    `|----------|-------|`,
    ...report.top_locations.map((l) => `| ${l.value} | ${l.count} |`),
    '',
    '## Top 10 Cuisines',
    '',
    `| Cuisine | Count |`,
    `|---------|-------|`,
    ...report.top_cuisines.map((c) => `| ${c.value} | ${c.count} |`),
    '',
  ];

  if (report.validation_errors.length > 0) {
    lines.push(
      '## Sample Validation Errors (first 20)',
      '',
      `| Row | Errors |`,
      `|-----|--------|`,
      ...report.validation_errors.map((e) => `| ${e.recordIndex} | ${e.errors.join('; ')} |`),
      '',
    );
  }

  return lines.join('\n');
}
