import { describe, expect, it } from 'vitest';

import { Deduplicator } from '@/ingestion/deduplicators/deduplicator';
import type { RestaurantCleaned } from '@/ingestion/types';

function makeRecord(
  name: string,
  location: string,
  votes = 100,
  rating: number | null = 4.0,
): RestaurantCleaned {
  return {
    name,
    location,
    rating,
    votes,
    cuisines: ['north indian'],
    cost_for_two: 500,
    cost_min: 500,
    cost_max: 500,
    rest_type: 'Casual Dining',
    dish_liked: null,
    online_order: true,
    book_table: false,
    address: null,
    phone: null,
    url: null,
    listed_in_type: null,
    listed_in_city: null,
    reviews_raw: null,
    menu_raw: null,
  };
}

describe('Deduplicator', () => {
  const dedup = new Deduplicator();

  it('passes through a dataset with no duplicates unchanged', () => {
    const records = [makeRecord('Jalsa', 'banashankari'), makeRecord('Spice Route', 'indiranagar')];
    const result = dedup.deduplicate(records);
    expect(result.unique).toHaveLength(2);
    expect(result.duplicatesRemoved).toBe(0);
  });

  it('removes duplicate record (same name + location)', () => {
    const records = [
      makeRecord('Jalsa', 'banashankari', 300),
      makeRecord('Jalsa', 'banashankari', 775),
    ];
    const result = dedup.deduplicate(records);
    expect(result.unique).toHaveLength(1);
    expect(result.duplicatesRemoved).toBe(1);
  });

  it('keeps the record with the highest vote count', () => {
    const low = makeRecord('Jalsa', 'banashankari', 200);
    const high = makeRecord('Jalsa', 'banashankari', 775);
    const result = dedup.deduplicate([low, high]);
    expect(result.unique[0].votes).toBe(775);
  });

  it('keeps highest-vote winner regardless of insertion order', () => {
    const high = makeRecord('Jalsa', 'banashankari', 775);
    const low = makeRecord('Jalsa', 'banashankari', 200);
    const result = dedup.deduplicate([high, low]);
    expect(result.unique[0].votes).toBe(775);
  });

  it('deduplication is case-insensitive for name and location', () => {
    const a = makeRecord('JALSA', 'BANASHANKARI', 300);
    const b = makeRecord('jalsa', 'banashankari', 500);
    const result = dedup.deduplicate([a, b]);
    expect(result.unique).toHaveLength(1);
    expect(result.unique[0].votes).toBe(500);
  });

  it('returns empty array for empty input', () => {
    const result = dedup.deduplicate([]);
    expect(result.unique).toHaveLength(0);
    expect(result.duplicatesRemoved).toBe(0);
    expect(result.totalInput).toBe(0);
  });

  it('handles multiple distinct duplicates independently', () => {
    const records = [
      makeRecord('A', 'loc1', 10),
      makeRecord('A', 'loc1', 50), // dup of above
      makeRecord('B', 'loc2', 20),
      makeRecord('B', 'loc2', 30), // dup of above
    ];
    const result = dedup.deduplicate(records);
    expect(result.unique).toHaveLength(2);
    expect(result.duplicatesRemoved).toBe(2);
    const votes = result.unique.map((r) => r.votes).sort();
    expect(votes).toEqual([30, 50]);
  });

  it('deduplicationKey() returns consistent composite key', () => {
    const record = makeRecord('  Jalsa  ', '  Banashankari  ');
    const key = dedup.deduplicationKey(record);
    expect(key).toBe('jalsa::banashankari');
  });
});
