import { describe, expect, it } from 'vitest';

import { runExplanationGenerator } from '@/services/recommendation/stages/explanation-generator';
import type { RecommendationRequest } from '@/services/recommendation/types';

// ── helpers ──────────────────────────────────────────────────────────────────

function makeRankedCandidate(overrides: {
  rank?: number;
  rating?: number;
  votes?: number;
  cuisines?: string[];
  id?: string;
}) {
  return {
    rank: overrides.rank ?? 1,
    score: 3.0,
    restaurant: {
      id: overrides.id ?? 'r-1',
      name: 'Test Place',
      location_id: 'loc-1',
      rating: overrides.rating ?? 4.0,
      votes: overrides.votes ?? 200,
      cost_for_two: null,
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
    cuisines: overrides.cuisines ?? [],
  };
}

const BASE_REQUEST: RecommendationRequest = {
  location: 'Koramangala',
  minRating: 4.0,
};

// ── tests ─────────────────────────────────────────────────────────────────────

describe('runExplanationGenerator', () => {
  it('returns empty array for empty input', () => {
    expect(runExplanationGenerator([], BASE_REQUEST, 'Koramangala')).toHaveLength(0);
  });

  it('produces explanations for each candidate', () => {
    const results = runExplanationGenerator(
      [makeRankedCandidate({}), makeRankedCandidate({ rank: 2, id: 'r-2' })],
      BASE_REQUEST,
      'Koramangala',
    );
    expect(results).toHaveLength(2);
    results.forEach((r) => expect(r.explanation).toBeTruthy());
  });

  it('uses "Highly rated" label for rating >= 4.5', () => {
    const [r] = runExplanationGenerator(
      [makeRankedCandidate({ rating: 4.8 })],
      BASE_REQUEST,
      'Koramangala',
    );
    expect(r!.explanation).toContain('Highly rated');
  });

  it('uses "Well-rated" label for rating >= 4.0', () => {
    const [r] = runExplanationGenerator(
      [makeRankedCandidate({ rating: 4.2 })],
      BASE_REQUEST,
      'Koramangala',
    );
    expect(r!.explanation).toContain('Well-rated');
  });

  it('uses "Solid" label for rating >= 3.5', () => {
    const [r] = runExplanationGenerator(
      [makeRankedCandidate({ rating: 3.7 })],
      BASE_REQUEST,
      'Koramangala',
    );
    expect(r!.explanation).toContain('Solid');
  });

  it('uses "Decent" label for rating < 3.5', () => {
    const [r] = runExplanationGenerator(
      [makeRankedCandidate({ rating: 3.0 })],
      BASE_REQUEST,
      'Koramangala',
    );
    expect(r!.explanation).toContain('Decent');
  });

  it('includes cuisine in title case when available', () => {
    const [r] = runExplanationGenerator(
      [makeRankedCandidate({ cuisines: ['north indian'] })],
      BASE_REQUEST,
      'Koramangala',
    );
    expect(r!.explanation).toContain('North Indian restaurant');
  });

  it('falls back to generic "restaurant" when no cuisines', () => {
    const [r] = runExplanationGenerator(
      [makeRankedCandidate({ cuisines: [] })],
      BASE_REQUEST,
      'Koramangala',
    );
    expect(r!.explanation).toMatch(/\brestaurant\b/);
    expect(r!.explanation).not.toContain('undefined');
  });

  it('includes location display name', () => {
    const [r] = runExplanationGenerator(
      [makeRankedCandidate({})],
      BASE_REQUEST,
      'Banashankari',
    );
    expect(r!.explanation).toContain('Banashankari');
  });

  it('includes vote count when votes > 0', () => {
    const [r] = runExplanationGenerator(
      [makeRankedCandidate({ votes: 775 })],
      BASE_REQUEST,
      'Koramangala',
    );
    expect(r!.explanation).toContain('775');
  });

  it('omits votes clause when votes is 0', () => {
    const [r] = runExplanationGenerator(
      [makeRankedCandidate({ votes: 0 })],
      BASE_REQUEST,
      'Koramangala',
    );
    expect(r!.explanation).not.toContain('votes');
  });

  it('includes budget clause when priceMin is specified', () => {
    const request: RecommendationRequest = { ...BASE_REQUEST, priceMin: 200 };
    const [r] = runExplanationGenerator([makeRankedCandidate({})], request, 'Koramangala');
    expect(r!.explanation).toContain('preferred budget');
  });

  it('includes budget clause when priceMax is specified', () => {
    const request: RecommendationRequest = { ...BASE_REQUEST, priceMax: 800 };
    const [r] = runExplanationGenerator([makeRankedCandidate({})], request, 'Koramangala');
    expect(r!.explanation).toContain('preferred budget');
  });

  it('omits budget clause when no price filter', () => {
    const [r] = runExplanationGenerator([makeRankedCandidate({})], BASE_REQUEST, 'Koramangala');
    expect(r!.explanation).not.toContain('budget');
  });

  it('passes rank, cuisines, score through to Recommendation', () => {
    const candidate = makeRankedCandidate({ rank: 3, cuisines: ['south indian'] });
    candidate.score = 2.9;
    const [r] = runExplanationGenerator([candidate], BASE_REQUEST, 'Koramangala');
    expect(r!.rank).toBe(3);
    expect(r!.cuisines).toEqual(['south indian']);
    expect(r!.score).toBe(2.9);
  });
});
