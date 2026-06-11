/**
 * TypeScript type definitions for the `cuisines` table.
 */

/** A row returned from SELECT on the cuisines table. */
export interface CuisineRow {
  id: string;
  name_normalized: string;
  display_name: string;
  created_at: Date;
}

/** Input shape for INSERT. */
export interface CreateCuisineInput {
  name_normalized: string;
  display_name: string;
}
