/**
 * Deduplicator — removes duplicate records using a name+location composite
 * key.
 *
 * Strategy (per spec):
 *   - Key = `${normalized_name}::${normalized_location}`
 *   - When duplicates collide, keep the record with the HIGHEST vote count.
 *   - The winning record is the canonical one forwarded to normalization.
 */

import type { RestaurantCleaned } from '../types';

export interface DedupResult {
  unique: RestaurantCleaned[];
  /** Number of records removed as duplicates. */
  duplicatesRemoved: number;
  /** Total input count. */
  totalInput: number;
}

export class Deduplicator {
  /**
   * Deduplicates an array of cleaned records.
   *
   * Iteration order is preserved for the winner of each key group.
   * The returned `unique` array preserves first-seen order (by key),
   * with the winner replacing its slot when a higher-vote duplicate arrives.
   */
  deduplicate(records: RestaurantCleaned[]): DedupResult {
    const seen = new Map<string, { index: number; record: RestaurantCleaned }>();
    const ordered: string[] = []; // insertion-ordered keys

    for (const record of records) {
      const key = this.deduplicationKey(record);
      const existing = seen.get(key);

      if (!existing) {
        seen.set(key, { index: ordered.length, record });
        ordered.push(key);
      } else if (record.votes > existing.record.votes) {
        // Replace with the higher-vote record (preserving original slot position)
        seen.set(key, { index: existing.index, record });
      }
      // else: current record has equal or fewer votes — discard silently
    }

    const unique = ordered.map((k) => seen.get(k)!.record);

    return {
      unique,
      duplicatesRemoved: records.length - unique.length,
      totalInput: records.length,
    };
  }

  /**
   * Returns the composite deduplication key for a cleaned record.
   * Public so tests and the pipeline can use it without instantiation tricks.
   */
  deduplicationKey(record: RestaurantCleaned): string {
    const name = record.name.trim().toLowerCase();
    const location = record.location.trim().toLowerCase();
    return `${name}::${location}`;
  }
}
