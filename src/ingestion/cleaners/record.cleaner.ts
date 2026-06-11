/**
 * RecordCleaner — orchestrates all individual cleaners to transform a
 * validated raw record into a `RestaurantCleaned` object.
 *
 * Each field cleaning step is delegated to its dedicated module so they can
 * be tested, replaced, or extended independently.
 */

import { parseCost } from './cost.cleaner';
import { parseCuisines } from './cuisine.cleaner';
import { normaliseLocation } from './location.cleaner';
import { normalisePhone } from './phone.cleaner';
import { parseRating } from './rating.cleaner';

import type { RestaurantCleaned, RestaurantRaw } from '../types';

export class RecordCleaner {
  /**
   * Transforms a validated raw record into a cleaned record with proper
   * types and normalised values.
   */
  clean(raw: RestaurantRaw): RestaurantCleaned {
    const cost = parseCost(raw['approx_cost(for two people)']);

    return {
      name: raw.name.trim(),
      location: normaliseLocation(raw.location),

      rating: parseRating(raw.rate),
      votes:
        typeof raw.votes === 'number' ? raw.votes : parseInt(String(raw.votes ?? '0'), 10) || 0,

      cuisines: parseCuisines(raw.cuisines),

      cost_for_two: cost.cost_for_two,
      cost_min: cost.cost_min,
      cost_max: cost.cost_max,

      rest_type: this.cleanOptionalString(raw.rest_type),
      dish_liked: this.cleanOptionalString(raw.dish_liked),

      online_order: this.parseYesNo(raw.online_order),
      book_table: this.parseYesNo(raw.book_table),

      address: this.cleanOptionalString(raw.address),
      phone: normalisePhone(raw.phone),
      url: this.cleanOptionalString(raw.url),

      listed_in_type: this.cleanOptionalString(raw['listed_in(type)']),
      listed_in_city: this.cleanOptionalString(raw['listed_in(city)']),

      reviews_raw: raw.reviews_list ?? null,
      menu_raw: raw.menu_item ?? null,
    };
  }

  /** Cleans an array of raw records. */
  cleanAll(records: RestaurantRaw[]): RestaurantCleaned[] {
    return records.map((r) => this.clean(r));
  }

  // ── Private helpers ──────────────────────────────────────────────────────

  private cleanOptionalString(value: string | null | undefined): string | null {
    if (value == null) return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private parseYesNo(value: string | null | undefined): boolean {
    if (value == null) return false;
    return value.trim().toLowerCase() === 'yes';
  }
}
