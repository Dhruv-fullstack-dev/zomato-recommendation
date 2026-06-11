/**
 * Zod schemas for raw Zomato dataset records.
 *
 * Design decisions:
 * - CSV yields all values as strings, so we pre-process before type checks.
 * - Only `name` and `location` are strictly required; everything else is
 *   optional/nullable so ingestion survives the 15% null-rating rows and
 *   other known quality issues without dropping otherwise valid records.
 * - We do NOT parse/transform domain values here (e.g. rating from "4.1/5"
 *   to a float). That happens in the cleaner layer.
 */

import { z } from 'zod';

// ── Helpers ────────────────────────────────────────────────────────────────

/** Coerces empty string / null / undefined to null, otherwise keeps string. */
const nullableStr = z.preprocess(
  (v) => (v == null || v === '' ? null : String(v)),
  z.string().nullable(),
);

/** Required string — empty / null fails. */
const requiredStr = z.preprocess(
  (v) => (v == null || v === '' ? undefined : String(v).trim()),
  z.string({ error: 'Field is required' }).min(1, 'Field must not be blank'),
);

/** Coerces to number if possible, falls back to 0. */
const coercedVotes = z.preprocess((v) => {
  if (v == null || v === '') return 0;
  const n = Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}, z.number().int().min(0));

// ── Raw restaurant schema ──────────────────────────────────────────────────

export const RestaurantRawSchema = z.object({
  name: requiredStr,
  location: requiredStr,

  rate: nullableStr,
  votes: coercedVotes.default(0),

  cuisines: nullableStr,
  'approx_cost(for two people)': nullableStr,

  rest_type: nullableStr,
  dish_liked: nullableStr,

  online_order: nullableStr,
  book_table: nullableStr,

  reviews_list: nullableStr,
  menu_item: nullableStr,

  address: nullableStr,
  phone: nullableStr,
  url: nullableStr,

  'listed_in(type)': nullableStr,
  'listed_in(city)': nullableStr,
});

export type RestaurantRawParsed = z.output<typeof RestaurantRawSchema>;

// ── Dataset schema (array of raw records) ─────────────────────────────────

export const DatasetSchema = z.array(RestaurantRawSchema);

export type DatasetParsed = z.output<typeof DatasetSchema>;
