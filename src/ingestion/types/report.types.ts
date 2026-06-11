/**
 * Types for the data quality report produced at the end of each pipeline run.
 */

export interface RatingBucket {
  /** Label such as "4.0–4.4". */
  label: string;
  count: number;
  percentage: number;
}

export interface FrequencyEntry {
  value: string;
  count: number;
  percentage: number;
}

export interface ValidationErrorSummary {
  recordIndex: number;
  name?: string;
  errors: string[];
}

export interface DataQualityReport {
  /** Pipeline version that produced this report. */
  pipeline_version: string;

  /** ISO 8601 timestamp of when the report was generated. */
  generated_at: string;

  /** Path to the source file that was ingested. */
  source_file: string;

  // ── Volume ───────────────────────────────────────────────────────────────

  total_records: number;
  valid_records: number;
  invalid_records: number;
  duplicate_records: number;
  records_after_deduplication: number;

  // ── Completeness ─────────────────────────────────────────────────────────

  /** Records where `rating` is null (NEW, missing, unparseable). */
  missing_ratings: number;

  /** Records where all cost fields are null. */
  missing_costs: number;

  /** Records with an empty cuisines array. */
  missing_cuisines: number;

  // ── Aggregate quality ─────────────────────────────────────────────────────

  average_rating: number | null;

  // ── Distributions ─────────────────────────────────────────────────────────

  rating_distribution: RatingBucket[];

  /** Top 20 locations by record count. */
  top_locations: FrequencyEntry[];

  /** Top 20 cuisines by occurrence across all records. */
  top_cuisines: FrequencyEntry[];

  // ── Errors ────────────────────────────────────────────────────────────────

  /** First 50 validation errors (capped to keep report size manageable). */
  validation_errors: ValidationErrorSummary[];
}
