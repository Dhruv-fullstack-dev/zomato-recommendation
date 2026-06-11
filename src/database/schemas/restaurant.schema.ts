/**
 * TypeScript type definitions for the `restaurants` table.
 *
 * The `RestaurantRow` mirrors every column in the table.
 * `RestaurantWithRelations` extends it with eager-loaded location/cuisines
 * — returned by repository methods that JOIN those tables.
 */

/** A raw row from the restaurants table. */
export interface RestaurantRow {
  id: string;
  name: string;
  location_id: string;
  rating: number | null;
  votes: number;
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
  ingested_at: Date;
  created_at: Date;
  updated_at: Date;
}

/** Restaurant row with location and cuisines eagerly loaded. */
export interface RestaurantWithRelations extends RestaurantRow {
  location_name: string;
  location_display: string;
  cuisines: string[]; // normalised cuisine names
}

/** Input shape for INSERT. id, created_at, updated_at are DB-generated. */
export interface CreateRestaurantInput {
  name: string;
  location_id: string;
  rating?: number | null;
  votes?: number;
  cost_for_two?: number | null;
  cost_min?: number | null;
  cost_max?: number | null;
  rest_type?: string | null;
  dish_liked?: string | null;
  online_order?: boolean;
  book_table?: boolean;
  address?: string | null;
  phone?: string | null;
  url?: string | null;
  listed_in_type?: string | null;
  listed_in_city?: string | null;
  reviews_raw?: string | null;
  menu_raw?: string | null;
  ingested_at: Date;
}

/** Pagination parameters for list queries. */
export interface PaginationParams {
  page?: number;
  pageSize?: number;
}

/** Filter parameters for the hard-filter query (Stage 1 of recommendation pipeline). */
export interface RestaurantFilterParams {
  locationId?: string;
  minRating?: number;
  cuisineIds?: string[];
  costMin?: number;
  costMax?: number;
  limit?: number;
  offset?: number;
}

/** A paginated result set. */
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
