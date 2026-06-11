/**
 * DatasetValidator — validates raw records against RestaurantRawSchema and
 * splits them into valid / invalid buckets.
 *
 * Validates record-by-record (not as a batch) so a single bad row doesn't
 * discard the entire dataset.
 */

import { type z } from 'zod';

import { RestaurantRawSchema } from './raw-schema';

import type { RawValidationError, RestaurantRaw } from '../types';

export interface ValidationResult {
  valid: RestaurantRaw[];
  invalid: RawValidationError[];
  total: number;
}

export class DatasetValidator {
  /**
   * Validates an array of unknown records.
   * Returns the valid subset (type-narrowed to `RestaurantRaw`) and a list
   * of errors for the records that failed.
   */
  validate(records: unknown[]): ValidationResult {
    const valid: RestaurantRaw[] = [];
    const invalid: RawValidationError[] = [];

    for (let i = 0; i < records.length; i++) {
      const result = RestaurantRawSchema.safeParse(records[i]);

      if (result.success) {
        valid.push(result.data as RestaurantRaw);
      } else {
        const errors = result.error.issues.map(
          (issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`,
        );

        invalid.push({
          recordIndex: i,
          record: (records[i] as Partial<RestaurantRaw>) ?? {},
          errors,
        });
      }
    }

    return { valid, invalid, total: records.length };
  }

  /**
   * Validates a single record. Returns the parsed record or throws a
   * descriptive error — intended for fixture / test data that must be valid.
   */
  validateOne(record: unknown): RestaurantRaw {
    const result = RestaurantRawSchema.safeParse(record);
    if (!result.success) {
      const msg = result.error.issues
        .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
        .join('; ');
      throw new Error(`Record validation failed: ${msg}`);
    }
    return result.data as RestaurantRaw;
  }

  /**
   * Returns how many fields are populated (non-null) in a raw record.
   * Used for completeness scoring in quality reports.
   */
  completenessScore(record: RestaurantRaw): number {
    const fields = Object.values(record);
    const populated = fields.filter((v) => v !== null && v !== undefined && v !== '');
    return populated.length / fields.length;
  }

  /** Validates via Zod — utility for checking custom schema subsets. */
  validateWithSchema<T>(
    schema: z.ZodType<T>,
    value: unknown,
  ): { success: true; data: T } | { success: false; errors: string[] } {
    const result = schema.safeParse(value);
    if (result.success) return { success: true, data: result.data };
    return {
      success: false,
      errors: result.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`),
    };
  }
}
