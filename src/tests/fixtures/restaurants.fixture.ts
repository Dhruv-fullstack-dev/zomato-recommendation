import type { RestaurantRow } from '@/database/schemas';

export function makeRestaurantRow(overrides: Partial<RestaurantRow> = {}): RestaurantRow {
  return {
    id: 'r-1',
    name: 'Spice Garden',
    location_id: 'loc-1',
    rating: 4.3,
    votes: 500,
    cost_for_two: 600,
    cost_min: null,
    cost_max: null,
    rest_type: 'Casual Dining',
    dish_liked: null,
    online_order: true,
    book_table: false,
    address: '123 MG Road, Koramangala',
    phone: null,
    url: null,
    listed_in_type: null,
    listed_in_city: null,
    reviews_raw: null,
    menu_raw: null,
    ingested_at: new Date('2024-01-01'),
    created_at: new Date('2024-01-01'),
    updated_at: new Date('2024-01-01'),
    ...overrides,
  };
}

export const RESTAURANT_FIXTURES: RestaurantRow[] = [
  makeRestaurantRow({ id: 'r-1', name: 'Spice Garden', rating: 4.5, votes: 775 }),
  makeRestaurantRow({ id: 'r-2', name: 'The Biryani House', rating: 4.2, votes: 430 }),
  makeRestaurantRow({ id: 'r-3', name: 'Pizza Central', rating: 4.0, votes: 210 }),
];

export const CUISINE_MAP = new Map<string, string[]>([
  ['r-1', ['north indian']],
  ['r-2', ['biryani', 'mughlai']],
  ['r-3', ['pizza', 'italian']],
]);
