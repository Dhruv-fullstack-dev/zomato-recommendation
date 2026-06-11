import { describe, expect, it } from 'vitest';

import { buildPrompt } from '@/services/ai/prompt-builder';
import type { GeminiRankingInput } from '@/services/ai/types';
import type { RecommendationRequest } from '@/services/recommendation/types';

// ── helpers ──────────────────────────────────────────────────────────────────

function makeCandidate(id: string, name: string) {
  return {
    score: 3.5,
    cuisineMatch: true,
    cuisines: ['north indian'],
    restaurant: {
      id,
      name,
      location_id: 'loc-1',
      rating: 4.2,
      votes: 300,
      cost_for_two: 600,
      cost_min: null,
      cost_max: null,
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
      ingested_at: new Date(),
      created_at: new Date(),
      updated_at: new Date(),
    },
  };
}

const BASE_REQUEST: RecommendationRequest = {
  location: 'Koramangala',
  minRating: 4.0,
};

function makeInput(overrides: Partial<GeminiRankingInput> = {}): GeminiRankingInput {
  return {
    request: BASE_REQUEST,
    candidates: [makeCandidate('r-1', 'Spice Garden'), makeCandidate('r-2', 'Curry House')],
    locationDisplay: 'Koramangala',
    ...overrides,
  };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('buildPrompt', () => {
  it('includes the location display name', () => {
    const prompt = buildPrompt(makeInput({ locationDisplay: 'Banashankari' }));
    expect(prompt).toContain('Banashankari');
  });

  it('includes the minimum rating', () => {
    const prompt = buildPrompt(makeInput({ request: { ...BASE_REQUEST, minRating: 4.5 } }));
    expect(prompt).toContain('4.5');
  });

  it('includes candidate restaurant ids', () => {
    const prompt = buildPrompt(makeInput());
    expect(prompt).toContain('r-1');
    expect(prompt).toContain('r-2');
  });

  it('includes candidate restaurant names', () => {
    const prompt = buildPrompt(makeInput());
    expect(prompt).toContain('Spice Garden');
    expect(prompt).toContain('Curry House');
  });

  it('includes cuisine preference when specified', () => {
    const prompt = buildPrompt(
      makeInput({ request: { ...BASE_REQUEST, cuisine: 'North Indian' } }),
    );
    expect(prompt).toContain('North Indian');
  });

  it('shows "any" for cuisine when not specified', () => {
    const prompt = buildPrompt(makeInput());
    expect(prompt).toContain('any');
  });

  it('includes price range when specified', () => {
    const prompt = buildPrompt(
      makeInput({ request: { ...BASE_REQUEST, priceMin: 200, priceMax: 800 } }),
    );
    expect(prompt).toContain('200');
    expect(prompt).toContain('800');
  });

  it('shows "any" for price range when not specified', () => {
    const prompt = buildPrompt(makeInput());
    // price range clause should show "any"
    expect(prompt).toMatch(/Price range:\s*any/i);
  });

  it('includes candidate count in the prompt', () => {
    const prompt = buildPrompt(makeInput());
    expect(prompt).toContain('2');
  });

  it('instructs Gemini to return only JSON', () => {
    const prompt = buildPrompt(makeInput());
    expect(prompt).toContain('Return ONLY valid JSON');
  });

  it('includes rule not to invent restaurants', () => {
    const prompt = buildPrompt(makeInput());
    expect(prompt.toLowerCase()).toContain('never invent');
  });

  it('includes restaurantId field in example JSON structure', () => {
    const prompt = buildPrompt(makeInput());
    expect(prompt).toContain('"restaurantId"');
  });
});
