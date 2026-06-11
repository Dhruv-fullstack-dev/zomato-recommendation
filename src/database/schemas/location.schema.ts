/**
 * TypeScript type definitions for the `locations` table.
 *
 * These types mirror the SQL column definitions exactly so that repository
 * code is fully type-safe without an ORM.
 */

/** A row returned from SELECT on the locations table. */
export interface LocationRow {
  id: string;
  name_normalized: string;
  display_name: string;
  city: string;
  created_at: Date;
}

/** Input shape for INSERT — id and created_at are DB-generated. */
export interface CreateLocationInput {
  name_normalized: string;
  display_name: string;
  city?: string;
}
