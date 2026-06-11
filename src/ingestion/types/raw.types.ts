/**
 * Types representing the raw Zomato dataset record exactly as it arrives
 * from the CSV / JSON file — before any cleaning or transformation.
 *
 * Field names intentionally mirror the dataset headers verbatim, including
 * special characters, so the Zod schema can validate the incoming shape
 * without any intermediate mapping.
 */

export interface RestaurantRaw {
  /** Restaurant display name. Required. */
  name: string;

  /** Neighbourhood name (Bengaluru area). Required. */
  location: string;

  /** Rating string, e.g. "4.1/5", "NEW", null. */
  rate?: string | null;

  /** Vote count. May arrive as a string from CSV. */
  votes?: string | number | null;

  /** Comma-separated cuisine labels, e.g. "North Indian, Mughlai, Chinese". */
  cuisines?: string | null;

  /** Approximate cost for two people, e.g. "800", "1,200". */
  'approx_cost(for two people)'?: string | null;

  /** Restaurant type, e.g. "Casual Dining", "Quick Bites". */
  rest_type?: string | null;

  /** Popular dishes at this restaurant. */
  dish_liked?: string | null;

  /** Whether online ordering is available: "Yes" / "No". */
  online_order?: string | null;

  /** Whether table booking is available: "Yes" / "No". */
  book_table?: string | null;

  /** Serialised Python list of (rating, review) tuples. Preserved as-is. */
  reviews_list?: string | null;

  /** Serialised list of menu items. Preserved as-is. */
  menu_item?: string | null;

  /** Full street address. */
  address?: string | null;

  /** Phone number(s). May be multi-line for multiple numbers. */
  phone?: string | null;

  /** Zomato URL. */
  url?: string | null;

  /** Listing category, e.g. "Dine-out", "Delivery". */
  'listed_in(type)'?: string | null;

  /** City, typically "Bangalore". */
  'listed_in(city)'?: string | null;
}

/** A single validation failure on a raw record. */
export interface RawValidationError {
  /** Zero-based index in the source file. */
  recordIndex: number;

  /** Snapshot of the raw record that failed. */
  record: Partial<RestaurantRaw>;

  /** Human-readable list of what was wrong. */
  errors: string[];
}
