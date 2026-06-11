import { describe, expect, it } from 'vitest';

import { buildReport, reportToJson, reportToMarkdown } from '@/ingestion/reports/quality.report';
import type { RestaurantNormalized } from '@/ingestion/types';

function makeNormalized(overrides: Partial<RestaurantNormalized> = {}): RestaurantNormalized {
  return {
    id: 'test-id-1',
    ingested_at: '2024-01-01T00:00:00.000Z',
    name: 'Test',
    location: 'indiranagar',
    rating: 4.0,
    votes: 100,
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
    ...overrides,
  };
}

const baseInput = {
  sourceFile: '/data/raw/test.csv',
  totalRecords: 100,
  validRecords: 90,
  invalidRecords: 10,
  duplicateRecords: 5,
  validationErrors: [],
};

describe('buildReport', () => {
  it('populates volume fields correctly', () => {
    const records = [makeNormalized()];
    const report = buildReport({ ...baseInput, records });

    expect(report.total_records).toBe(100);
    expect(report.valid_records).toBe(90);
    expect(report.invalid_records).toBe(10);
    expect(report.duplicate_records).toBe(5);
    expect(report.records_after_deduplication).toBe(1);
  });

  it('counts missing ratings correctly', () => {
    const records = [
      makeNormalized({ rating: 4.0 }),
      makeNormalized({ rating: null }),
      makeNormalized({ rating: null }),
    ];
    const report = buildReport({ ...baseInput, records });
    expect(report.missing_ratings).toBe(2);
  });

  it('counts missing costs correctly', () => {
    const records = [
      makeNormalized({ cost_for_two: 500, cost_min: 500, cost_max: 500 }),
      makeNormalized({ cost_for_two: null, cost_min: null, cost_max: null }),
    ];
    const report = buildReport({ ...baseInput, records });
    expect(report.missing_costs).toBe(1);
  });

  it('computes average rating from rated records only', () => {
    const records = [
      makeNormalized({ rating: 4.0 }),
      makeNormalized({ rating: 3.0 }),
      makeNormalized({ rating: null }),
    ];
    const report = buildReport({ ...baseInput, records });
    expect(report.average_rating).toBe(3.5);
  });

  it('returns null average_rating when all ratings are missing', () => {
    const records = [makeNormalized({ rating: null })];
    const report = buildReport({ ...baseInput, records });
    expect(report.average_rating).toBeNull();
  });

  it('builds top_locations with correct counts', () => {
    const records = [
      makeNormalized({ location: 'indiranagar' }),
      makeNormalized({ location: 'indiranagar' }),
      makeNormalized({ location: 'koramangala' }),
    ];
    const report = buildReport({ ...baseInput, records });
    expect(report.top_locations[0]).toMatchObject({ value: 'indiranagar', count: 2 });
  });

  it('builds top_cuisines flattening all cuisines arrays', () => {
    const records = [
      makeNormalized({ cuisines: ['north indian', 'mughlai'] }),
      makeNormalized({ cuisines: ['north indian'] }),
    ];
    const report = buildReport({ ...baseInput, records });
    expect(report.top_cuisines[0]).toMatchObject({ value: 'north indian', count: 2 });
  });

  it('caps stored validation_errors at 50', () => {
    const errors = Array.from({ length: 100 }, (_, i) => ({
      recordIndex: i,
      record: {},
      errors: ['name: required'],
    }));
    const report = buildReport({ ...baseInput, records: [], validationErrors: errors });
    expect(report.validation_errors.length).toBeLessThanOrEqual(50);
  });

  it('builds a rating_distribution with expected buckets', () => {
    const records = [makeNormalized({ rating: 4.5 }), makeNormalized({ rating: null })];
    const report = buildReport({ ...baseInput, records });
    const labels = report.rating_distribution.map((b) => b.label);
    expect(labels).toContain('unrated');
    expect(labels).toContain('4.1–4.5');
  });
});

describe('reportToJson', () => {
  it('returns a parseable JSON string', () => {
    const report = buildReport({ ...baseInput, records: [makeNormalized()] });
    const json = reportToJson(report);
    expect(() => JSON.parse(json)).not.toThrow();
  });

  it('round-trips the report through JSON', () => {
    const report = buildReport({ ...baseInput, records: [makeNormalized()] });
    const parsed = JSON.parse(reportToJson(report));
    expect(parsed.pipeline_version).toBe(report.pipeline_version);
    expect(parsed.total_records).toBe(report.total_records);
  });
});

describe('reportToMarkdown', () => {
  it('returns a non-empty string', () => {
    const report = buildReport({ ...baseInput, records: [makeNormalized()] });
    expect(reportToMarkdown(report).length).toBeGreaterThan(0);
  });

  it('includes the report heading', () => {
    const report = buildReport({ ...baseInput, records: [makeNormalized()] });
    expect(reportToMarkdown(report)).toContain('# Data Quality Report');
  });

  it('includes record counts table', () => {
    const report = buildReport({ ...baseInput, records: [makeNormalized()] });
    const md = reportToMarkdown(report);
    expect(md).toContain('Total records loaded');
  });

  it('includes rating distribution section', () => {
    const report = buildReport({ ...baseInput, records: [makeNormalized()] });
    expect(reportToMarkdown(report)).toContain('Rating Distribution');
  });
});
