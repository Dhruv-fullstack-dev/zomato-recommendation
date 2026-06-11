import { describe, expect, it } from 'vitest';

import { parseCost } from '@/ingestion/cleaners/cost.cleaner';
import { hasCuisine, parseCuisines } from '@/ingestion/cleaners/cuisine.cleaner';
import { locationKey, normaliseLocation } from '@/ingestion/cleaners/location.cleaner';
import { normalisePhone } from '@/ingestion/cleaners/phone.cleaner';
import { parseRating } from '@/ingestion/cleaners/rating.cleaner';
import { RecordCleaner } from '@/ingestion/cleaners/record.cleaner';
import type { RestaurantRaw } from '@/ingestion/types';

// ── parseRating ───────────────────────────────────────────────────────────────

describe('parseRating', () => {
  it('parses "4.1/5" → 4.1', () => {
    expect(parseRating('4.1/5')).toBe(4.1);
  });

  it('parses "3.8 /5" with trailing space → 3.8', () => {
    expect(parseRating('3.8 /5')).toBe(3.8);
  });

  it('rounds to 1 decimal place', () => {
    expect(parseRating('4.25/5')).toBe(4.3);
  });

  it('parses a plain float with no denominator', () => {
    expect(parseRating('4.0')).toBe(4.0);
  });

  it('returns null for "NEW"', () => {
    expect(parseRating('NEW')).toBeNull();
  });

  it('returns null for "Too Far To Rate"', () => {
    expect(parseRating('Too Far To Rate')).toBeNull();
  });

  it('returns null for "-"', () => {
    expect(parseRating('-')).toBeNull();
  });

  it('returns null for null input', () => {
    expect(parseRating(null)).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(parseRating('')).toBeNull();
  });

  it('returns null for out-of-range value > 5', () => {
    expect(parseRating('6.0/5')).toBeNull();
  });

  it('returns null for negative value', () => {
    expect(parseRating('-1.0')).toBeNull();
  });
});

// ── parseCost ─────────────────────────────────────────────────────────────────

describe('parseCost', () => {
  it('parses single integer', () => {
    expect(parseCost('800')).toEqual({ cost_for_two: 800, cost_min: 800, cost_max: 800 });
  });

  it('parses thousands separator "1,200"', () => {
    expect(parseCost('1,200')).toEqual({ cost_for_two: 1200, cost_min: 1200, cost_max: 1200 });
  });

  it('parses comma-space range "300, 600"', () => {
    expect(parseCost('300, 600')).toEqual({ cost_for_two: null, cost_min: 300, cost_max: 600 });
  });

  it('parses dash range "500-1000"', () => {
    expect(parseCost('500-1000')).toEqual({ cost_for_two: null, cost_min: 500, cost_max: 1000 });
  });

  it('normalises reversed range min/max', () => {
    const result = parseCost('1000-500');
    expect(result.cost_min).toBe(500);
    expect(result.cost_max).toBe(1000);
  });

  it('returns all-null for null input', () => {
    expect(parseCost(null)).toEqual({ cost_for_two: null, cost_min: null, cost_max: null });
  });

  it('returns all-null for empty string', () => {
    expect(parseCost('')).toEqual({ cost_for_two: null, cost_min: null, cost_max: null });
  });

  it('returns all-null for non-numeric input', () => {
    expect(parseCost('unknown')).toEqual({ cost_for_two: null, cost_min: null, cost_max: null });
  });
});

// ── parseCuisines ─────────────────────────────────────────────────────────────

describe('parseCuisines', () => {
  it('splits comma-separated string', () => {
    expect(parseCuisines('North Indian, Mughlai, Chinese')).toEqual([
      'north indian',
      'mughlai',
      'chinese',
    ]);
  });

  it('lowercases all entries', () => {
    expect(parseCuisines('BIRYANI')).toEqual(['biryani']);
  });

  it('trims whitespace around each entry', () => {
    expect(parseCuisines('  Pasta ,  Pizza  ')).toEqual(['pasta', 'pizza']);
  });

  it('deduplicates entries', () => {
    expect(parseCuisines('Indian, Indian, Mughlai')).toEqual(['indian', 'mughlai']);
  });

  it('returns empty array for null', () => {
    expect(parseCuisines(null)).toEqual([]);
  });

  it('returns empty array for empty string', () => {
    expect(parseCuisines('')).toEqual([]);
  });

  it('preserves order (first-seen)', () => {
    expect(parseCuisines('C, A, B')).toEqual(['c', 'a', 'b']);
  });
});

describe('hasCuisine', () => {
  it('matches case-insensitively', () => {
    expect(hasCuisine(['north indian', 'mughlai'], 'North Indian')).toBe(true);
  });

  it('returns false when not present', () => {
    expect(hasCuisine(['north indian'], 'chinese')).toBe(false);
  });
});

// ── normaliseLocation ─────────────────────────────────────────────────────────

describe('normaliseLocation', () => {
  it('lowercases and trims', () => {
    expect(normaliseLocation('  Banashankari  ')).toBe('banashankari');
  });

  it('collapses internal whitespace', () => {
    // Use a location not in the alias table to test whitespace collapsing in isolation
    expect(normaliseLocation('White  Field  Area')).toBe('white field area');
  });

  it('resolves alias "Indira Nagar" → "indiranagar"', () => {
    expect(normaliseLocation('Indira Nagar')).toBe('indiranagar');
  });

  it('resolves alias "HSR" → "hsr layout"', () => {
    expect(normaliseLocation('HSR')).toBe('hsr layout');
  });

  it('passes through unknown locations in lowercase', () => {
    expect(normaliseLocation('Whitefield')).toBe('whitefield');
  });
});

describe('locationKey', () => {
  it('returns the same value as normaliseLocation', () => {
    expect(locationKey('Koramangala')).toBe(normaliseLocation('Koramangala'));
  });
});

// ── normalisePhone ────────────────────────────────────────────────────────────

describe('normalisePhone', () => {
  it('returns single number unchanged', () => {
    expect(normalisePhone('080 42297555')).toBe('080 42297555');
  });

  it('extracts first number when multiple separated by newline', () => {
    expect(normalisePhone('080 42297555\r\n+91 9743772233')).toBe('080 42297555');
  });

  it('extracts first number separated by semicolons', () => {
    expect(normalisePhone('+91 9876543210; +91 9123456789')).toBe('+91 9876543210');
  });

  it('returns null for null input', () => {
    expect(normalisePhone(null)).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(normalisePhone('')).toBeNull();
  });

  it('returns null for too-short value', () => {
    expect(normalisePhone('123')).toBeNull();
  });
});

// ── RecordCleaner ─────────────────────────────────────────────────────────────

describe('RecordCleaner', () => {
  const cleaner = new RecordCleaner();

  const minimal: RestaurantRaw = {
    name: '  Jalsa  ',
    location: 'Banashankari',
    rate: '4.1/5',
    votes: 775,
    cuisines: 'North Indian, Mughlai',
    'approx_cost(for two people)': '800',
    online_order: 'Yes',
    book_table: 'No',
  };

  it('trims name whitespace', () => {
    expect(cleaner.clean(minimal).name).toBe('Jalsa');
  });

  it('normalises location to lowercase', () => {
    expect(cleaner.clean(minimal).location).toBe('banashankari');
  });

  it('parses rating', () => {
    expect(cleaner.clean(minimal).rating).toBe(4.1);
  });

  it('sets online_order boolean from Yes/No string', () => {
    expect(cleaner.clean(minimal).online_order).toBe(true);
    expect(cleaner.clean({ ...minimal, online_order: 'No' }).online_order).toBe(false);
  });

  it('sets book_table boolean', () => {
    expect(cleaner.clean(minimal).book_table).toBe(false);
  });

  it('splits cuisines into array', () => {
    expect(cleaner.clean(minimal).cuisines).toEqual(['north indian', 'mughlai']);
  });

  it('cleanAll returns the same count of records', () => {
    expect(cleaner.cleanAll([minimal, minimal])).toHaveLength(2);
  });

  it('sets null for missing optional fields', () => {
    const result = cleaner.clean(minimal);
    expect(result.phone).toBeNull();
    expect(result.rest_type).toBeNull();
  });
});
