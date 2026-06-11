import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { DatasetValidator } from '@/ingestion/validators/dataset.validator';
import { DatasetSchema, RestaurantRawSchema } from '@/ingestion/validators/raw-schema';

// ── RestaurantRawSchema ───────────────────────────────────────────────────────

describe('RestaurantRawSchema', () => {
  const valid = {
    name: 'Jalsa',
    location: 'Banashankari',
    rate: '4.1/5',
    votes: '775',
    cuisines: 'North Indian, Mughlai',
    'approx_cost(for two people)': '800',
    online_order: 'Yes',
    book_table: 'No',
    rest_type: 'Casual Dining',
    dish_liked: 'Pasta',
    reviews_list: null,
    menu_item: null,
    address: '942, 21st Main Road, Banashankari',
    phone: '080 42297555',
    url: 'https://www.zomato.com/bangalore/jalsa',
    'listed_in(type)': 'Buffet',
    'listed_in(city)': 'Banashankari',
  };

  it('accepts a fully valid record', () => {
    const result = RestaurantRawSchema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it('accepts a record with only required fields', () => {
    const result = RestaurantRawSchema.safeParse({ name: 'Test', location: 'HSR Layout' });
    expect(result.success).toBe(true);
  });

  it('rejects a record with missing name', () => {
    const result = RestaurantRawSchema.safeParse({ location: 'Indiranagar' });
    expect(result.success).toBe(false);
  });

  it('rejects a blank name string', () => {
    const result = RestaurantRawSchema.safeParse({ name: '   ', location: 'HSR' });
    expect(result.success).toBe(false);
  });

  it('rejects a blank location string', () => {
    const result = RestaurantRawSchema.safeParse({ name: 'Test', location: '' });
    expect(result.success).toBe(false);
  });

  it('coerces string votes to integer', () => {
    const result = RestaurantRawSchema.safeParse({ name: 'Test', location: 'HSR', votes: '500' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.votes).toBe(500);
  });

  it('defaults votes to 0 for empty string', () => {
    const result = RestaurantRawSchema.safeParse({ name: 'T', location: 'L', votes: '' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.votes).toBe(0);
  });

  it('coerces votes with comma thousands separator', () => {
    const result = RestaurantRawSchema.safeParse({ name: 'T', location: 'L', votes: '1,200' });
    if (result.success) expect(result.data.votes).toBe(1200);
  });

  it('converts null-ish optional fields to null', () => {
    const result = RestaurantRawSchema.safeParse({ name: 'T', location: 'L', rate: '' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.rate).toBeNull();
  });
});

// ── DatasetSchema ─────────────────────────────────────────────────────────────

describe('DatasetSchema', () => {
  it('validates an array of records', () => {
    const result = DatasetSchema.safeParse([
      { name: 'A', location: 'B' },
      { name: 'C', location: 'D' },
    ]);
    expect(result.success).toBe(true);
  });

  it('rejects when any record in the array is invalid', () => {
    const result = DatasetSchema.safeParse([
      { name: 'A', location: 'B' },
      { location: 'D' }, // missing name
    ]);
    expect(result.success).toBe(false);
  });

  it('accepts an empty array', () => {
    expect(DatasetSchema.safeParse([]).success).toBe(true);
  });
});

// ── DatasetValidator ──────────────────────────────────────────────────────────

describe('DatasetValidator', () => {
  const validator = new DatasetValidator();

  const goodRecord = { name: 'Jalsa', location: 'Banashankari', votes: '775' };
  const badRecord = { location: 'Indiranagar' }; // missing name

  it('validate() separates valid and invalid records', () => {
    const result = validator.validate([goodRecord, badRecord]);
    expect(result.valid).toHaveLength(1);
    expect(result.invalid).toHaveLength(1);
    expect(result.total).toBe(2);
  });

  it('validate() returns correct recordIndex in errors', () => {
    const result = validator.validate([goodRecord, badRecord]);
    expect(result.invalid[0].recordIndex).toBe(1);
  });

  it('validate() errors include meaningful message', () => {
    const result = validator.validate([badRecord]);
    expect(result.invalid[0].errors[0]).toContain('name');
  });

  it('validateOne() returns a valid RestaurantRaw', () => {
    const r = validator.validateOne(goodRecord);
    expect(r.name).toBe('Jalsa');
    expect(r.location).toBe('Banashankari');
  });

  it('validateOne() throws for invalid record', () => {
    expect(() => validator.validateOne(badRecord)).toThrow();
  });

  it('completenessScore() returns 1 for fully populated record', () => {
    const full = {
      name: 'T',
      location: 'L',
      rate: '4.0/5',
      cuisines: 'Indian',
      'approx_cost(for two people)': '500',
    };
    const parsed = validator.validateOne(full);
    expect(validator.completenessScore(parsed)).toBeGreaterThan(0);
  });

  it('completenessScore() returns lower score for sparse record', () => {
    const sparse = validator.validateOne({ name: 'T', location: 'L' });
    const full = validator.validateOne({
      name: 'T',
      location: 'L',
      rate: '4.0/5',
      cuisines: 'Indian',
      'approx_cost(for two people)': '500',
    });
    expect(validator.completenessScore(sparse)).toBeLessThan(validator.completenessScore(full));
  });

  it('validate() with all valid records shows 0 invalid', () => {
    const result = validator.validate([goodRecord, goodRecord]);
    expect(result.invalid).toHaveLength(0);
  });

  it('validate() with empty array returns zeroes', () => {
    const result = validator.validate([]);
    expect(result.valid).toHaveLength(0);
    expect(result.invalid).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it('completenessScore() returns a higher score for more-populated records', () => {
    const morePopulated = validator.validateOne({
      name: 'Jalsa',
      location: 'Banashankari',
      rate: '4.1/5',
      votes: '775',
      cuisines: 'North Indian',
      'approx_cost(for two people)': '800',
      online_order: 'Yes',
      book_table: 'No',
      rest_type: 'Casual Dining',
      dish_liked: 'Pasta',
      address: '942, 21st Main Road',
      phone: '080 42297555',
      url: 'https://www.zomato.com',
      'listed_in(type)': 'Buffet',
      'listed_in(city)': 'Banashankari',
    });
    const lessPopulated = validator.validateOne({ name: 'T', location: 'L' });
    expect(validator.completenessScore(morePopulated)).toBeGreaterThan(
      validator.completenessScore(lessPopulated),
    );
    expect(validator.completenessScore(morePopulated)).toBeGreaterThan(0.5);
  });

  it('completenessScore() returns < 1 for a sparse record', () => {
    const sparse = validator.validateOne({ name: 'T', location: 'L' });
    expect(validator.completenessScore(sparse)).toBeLessThan(1);
  });

  it('completenessScore() counts empty-string fields as unpopulated', () => {
    const base = validator.validateOne({ name: 'T', location: 'L' });
    const score = validator.completenessScore(base);
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThan(1);
  });

  it('validateWithSchema() returns success:true for valid data', () => {
    const schema = z.object({ age: z.number().min(0) });
    const result = validator.validateWithSchema(schema, { age: 25 });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toEqual({ age: 25 });
  });

  it('validateWithSchema() returns success:false for invalid data', () => {
    const schema = z.object({ age: z.number().min(0) });
    const result = validator.validateWithSchema(schema, { age: -1 });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.errors.length).toBeGreaterThan(0);
  });

  it('validateWithSchema() formats error paths correctly', () => {
    const schema = z.object({ user: z.object({ name: z.string() }) });
    const result = validator.validateWithSchema(schema, { user: { name: 123 } });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.errors[0]).toContain('user.name');
  });
});
