/**
 * Types for restaurant records after cleaning and normalisation.
 *
 * There are two processed forms:
 *   RestaurantCleaned  — direct output of the cleaning stage; fields are
 *                        parsed to their correct types but no UUID yet.
 *   RestaurantNormalized — enriched form that Phase 3 will write to the DB;
 *                          includes a UUID, ingestion timestamp, and
 *                          properly-named columns matching the DB schema.
 */

// ── Cleaned (post-cleaning, pre-normalisation) ─────────────────────────────

export interface RestaurantCleaned {
  name: string;
  location: string;
  rating: number | null;
  votes: number;
  cuisines: string[];
  cost_for_two: number | null;
  cost_min: number | null;
  cost_max: number | null;
  rest_type: string | null;
  dish_liked: string | null;
  online_order: boolean;
  book_table: boolean;
  address: string | null;
  phone: string | null;
  url: string | null;
  listed_in_type: string | null;
  listed_in_city: string | null;
  reviews_raw: string | null;
  menu_raw: string | null;
}

// ── Normalized (ready for DB insert) ──────────────────────────────────────

export interface RestaurantNormalized extends RestaurantCleaned {
  /** UUID v4 — stable identifier for this restaurant record. */
  id: string;

  /** ISO 8601 timestamp when this record entered the pipeline. */
  ingested_at: string;
}
