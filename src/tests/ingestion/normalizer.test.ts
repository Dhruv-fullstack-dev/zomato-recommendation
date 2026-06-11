import { describe, expect, it } from 'vitest';

import { RestaurantNormalizer } from '@/ingestion/normalizers/restaurant.normalizer';
import type { RestaurantCleaned } from '@/ingestion/types';

const baseCleaned: RestaurantCleaned = {
  name: 'Jalsa',
  location: 'banashankari',
  rating: 4.1,
  votes: 775,
  cuisines: ['north indian', 'mughlai'],
  cost_for_two: 800,
  cost_min: 800,
  cost_max: 800,
  rest_type: 'Casual Dining',
  dish_liked: 'Pasta',
  online_order: true,
  book_table: false,
  address: '942, 21st Main Road, Banashankari, Bangalore',
  phone: '080 42297555',
  url: 'https://www.zomato.com/bangalore/jalsa-banashankari',
  listed_in_type: 'Buffet',
  listed_in_city: 'Banashankari',
  reviews_raw: null,
  menu_raw: null,
};

describe('RestaurantNormalizer', () => {
  it('adds an id field', () => {
    const n = new RestaurantNormalizer('2024-01-01T00:00:00.000Z');
    const result = n.normalize(baseCleaned);
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('string');
  });

  it('id is a valid UUID v4', () => {
    const n = new RestaurantNormalizer('2024-01-01T00:00:00.000Z');
    const result = n.normalize(baseCleaned);
    expect(result.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('stamps injected ingested_at on every record', () => {
    const ts = '2024-06-01T10:00:00.000Z';
    const n = new RestaurantNormalizer(ts);
    const result = n.normalize(baseCleaned);
    expect(result.ingested_at).toBe(ts);
  });

  it('preserves all cleaned fields', () => {
    const n = new RestaurantNormalizer('2024-01-01T00:00:00.000Z');
    const result = n.normalize(baseCleaned);
    expect(result.name).toBe(baseCleaned.name);
    expect(result.location).toBe(baseCleaned.location);
    expect(result.rating).toBe(baseCleaned.rating);
    expect(result.cuisines).toEqual(baseCleaned.cuisines);
    expect(result.cost_for_two).toBe(baseCleaned.cost_for_two);
    expect(result.online_order).toBe(baseCleaned.online_order);
  });

  it('each call to normalize() produces a unique id', () => {
    const n = new RestaurantNormalizer('2024-01-01T00:00:00.000Z');
    const a = n.normalize(baseCleaned);
    const b = n.normalize(baseCleaned);
    expect(a.id).not.toBe(b.id);
  });

  it('normalizeAll() processes an array and returns correct count', () => {
    const n = new RestaurantNormalizer('2024-01-01T00:00:00.000Z');
    const results = n.normalizeAll([baseCleaned, baseCleaned]);
    expect(results).toHaveLength(2);
    expect(results[0].id).not.toBe(results[1].id);
  });

  it('defaults ingested_at to a non-empty ISO string when not injected', () => {
    const n = new RestaurantNormalizer();
    const result = n.normalize(baseCleaned);
    expect(result.ingested_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
