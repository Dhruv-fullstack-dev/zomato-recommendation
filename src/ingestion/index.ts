/**
 * Public API for the ingestion subsystem.
 * Import from '@/ingestion' in application code and tests.
 */

// Types
export type {
  DataQualityReport,
  DedupStats,
  ExportStats,
  FrequencyEntry,
  LoadStats,
  PipelineOptions,
  PipelineResult,
  RatingBucket,
  RawValidationError,
  RestaurantCleaned,
  RestaurantNormalized,
  RestaurantRaw,
  ValidationErrorSummary,
  ValidationStats,
} from './types';

// Validators
export { DatasetValidator } from './validators/dataset.validator';
export { DatasetSchema, RestaurantRawSchema } from './validators/raw-schema';

// Cleaners
export { parseCost } from './cleaners/cost.cleaner';
export { parseCuisines, hasCuisine } from './cleaners/cuisine.cleaner';
export { locationKey, normaliseLocation } from './cleaners/location.cleaner';
export { normalisePhone } from './cleaners/phone.cleaner';
export { parseRating } from './cleaners/rating.cleaner';
export { RecordCleaner } from './cleaners/record.cleaner';

// Normalizer
export { RestaurantNormalizer } from './normalizers/restaurant.normalizer';

// Deduplicator
export { Deduplicator } from './deduplicators/deduplicator';

// Loader
export { loadCSV, loadDataset, loadJSON } from './loaders/dataset.loader';

// Reports
export { buildReport, reportToJson, reportToMarkdown } from './reports/quality.report';

// Pipeline
export { DatasetPipeline } from './transformers/pipeline';
