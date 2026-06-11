import { describe, expect, it } from 'vitest';

import { runResponseFormatter } from '@/services/recommendation/stages/response-formatter';
import type { Recommendation } from '@/services/recommendation/types';

// ── helpers ──────────────────────────────────────────────────────────────────

function makeRecommendation(rank = 1): Recommendation {
  return {
    rank,
    score: 3.5,
    explanation: 'Well-rated restaurant in Koramangala.',
    cuisines: ['north indian'],
    restaurant: {
      id: `r-${rank}`,
      name: 'Test Restaurant',
      location_id: 'loc-1',
      rating: 4.1,
      votes: 200,
      cost_for_two: 500,
      cost_min: null,
      cost_max: null,
      rest_type: null,
      dish_liked: null,
      online_order: false,
      book_table: false,
      address: null,
      phone: null,
      url: null,
      listed_in_type: null,
      listed_in_city: null,
      reviews_raw: null,
      menu_raw: null,
      ingested_at: new Date(),
      created_at: new Date(),
      updated_at: new Date(),
    },
  };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('runResponseFormatter', () => {
  it('sets aiGenerated to false', () => {
    const result = runResponseFormatter([], 0);
    expect(result.aiGenerated).toBe(false);
  });

  it('sets totalMatches correctly', () => {
    const result = runResponseFormatter([], 42);
    expect(result.totalMatches).toBe(42);
  });

  it('includes an ISO generatedAt timestamp', () => {
    const result = runResponseFormatter([], 0);
    expect(() => new Date(result.generatedAt)).not.toThrow();
    expect(result.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('adds message when recommendations is empty', () => {
    const result = runResponseFormatter([], 0);
    expect(result.message).toBe('No matching restaurants found');
  });

  it('does not add message when recommendations is non-empty', () => {
    const result = runResponseFormatter([makeRecommendation()], 1);
    expect(result.message).toBeUndefined();
  });

  it('returns recommendations array unchanged', () => {
    const recs = [makeRecommendation(1), makeRecommendation(2)];
    const result = runResponseFormatter(recs, 2);
    expect(result.recommendations).toHaveLength(2);
    expect(result.recommendations[0]!.rank).toBe(1);
    expect(result.recommendations[1]!.rank).toBe(2);
  });

  it('totalMatches can differ from recommendations length (pre-truncation count)', () => {
    // totalMatches = DB matches before Stage 2 truncation
    const result = runResponseFormatter([makeRecommendation()], 50);
    expect(result.recommendations).toHaveLength(1);
    expect(result.totalMatches).toBe(50);
  });
});
