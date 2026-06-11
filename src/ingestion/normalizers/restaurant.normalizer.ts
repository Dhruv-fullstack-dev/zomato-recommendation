/**
 * RestaurantNormalizer — lifts a `RestaurantCleaned` record into the final
 * `RestaurantNormalized` shape by adding a stable UUID and ingestion timestamp.
 *
 * UUID strategy: crypto.randomUUID() (Node built-in, no external package).
 * The ID is deterministic-by-convention — if we re-ingest the same file the
 * records will receive new IDs.  Deduplication (name+location key) happens
 * in the pipeline BEFORE normalization so duplicates never reach this class.
 */

import type { RestaurantCleaned, RestaurantNormalized } from '../types';

export class RestaurantNormalizer {
  private readonly ingestedAt: string;

  /**
   * @param ingestedAt ISO-8601 timestamp stamped on every record.
   *   Defaults to the current time. Inject a fixed value in tests.
   */
  constructor(ingestedAt?: string) {
    this.ingestedAt = ingestedAt ?? new Date().toISOString();
  }

  /** Normalises a single cleaned record. */
  normalize(cleaned: RestaurantCleaned): RestaurantNormalized {
    return {
      ...cleaned,
      id: crypto.randomUUID(),
      ingested_at: this.ingestedAt,
    };
  }

  /** Normalises an array of cleaned records. */
  normalizeAll(records: RestaurantCleaned[]): RestaurantNormalized[] {
    return records.map((r) => this.normalize(r));
  }
}
