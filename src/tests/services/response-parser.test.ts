import { describe, expect, it } from 'vitest';

import { parseAiResponse } from '@/services/ai/response-parser';
import { GeminiError } from '@/services/ai/types';
import type { ScoredCandidate } from '@/services/recommendation/types';

// ── helpers ──────────────────────────────────────────────────────────────────

function makeCandidate(id: string): ScoredCandidate {
  return {
    score: 3.5,
    cuisineMatch: true,
    cuisines: ['north indian'],
    restaurant: {
      id,
      name: `Restaurant ${id}`,
      location_id: 'loc-1',
      rating: 4.0,
      votes: 200,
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
  };
}

const CANDIDATES = [makeCandidate('r-1'), makeCandidate('r-2')];

function validJson(overrides: Partial<{ restaurantId: string; rank: number; score: number; explanation: string }> = {}) {
  return JSON.stringify({
    recommendations: [
      { restaurantId: 'r-1', rank: 1, score: 0.9, explanation: 'Great food', ...overrides },
      { restaurantId: 'r-2', rank: 2, score: 0.7, explanation: 'Good vibes' },
    ],
  });
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('parseAiResponse', () => {
  it('parses a valid response successfully', () => {
    const result = parseAiResponse(validJson(), CANDIDATES);
    expect(result.recommendations).toHaveLength(2);
    expect(result.recommendations[0]!.restaurantId).toBe('r-1');
    expect(result.recommendations[0]!.rank).toBe(1);
    expect(result.recommendations[0]!.score).toBe(0.9);
  });

  it('throws GeminiError(INVALID_RESPONSE) for non-JSON text', () => {
    expect(() => parseAiResponse('not json at all', CANDIDATES)).toThrow(GeminiError);
    try {
      parseAiResponse('not json', CANDIDATES);
    } catch (e) {
      expect((e as GeminiError).code).toBe('INVALID_RESPONSE');
    }
  });

  it('throws GeminiError(INVALID_RESPONSE) for JSON missing recommendations field', () => {
    expect(() => parseAiResponse('{}', CANDIDATES)).toThrow(GeminiError);
  });

  it('throws GeminiError(INVALID_RESPONSE) for empty recommendations array', () => {
    const raw = JSON.stringify({ recommendations: [] });
    expect(() => parseAiResponse(raw, CANDIDATES)).toThrow(GeminiError);
  });

  it('throws GeminiError(INVALID_RESPONSE) for invalid rank (not integer)', () => {
    const raw = JSON.stringify({
      recommendations: [{ restaurantId: 'r-1', rank: 1.5, score: 0.9, explanation: 'ok' }],
    });
    expect(() => parseAiResponse(raw, CANDIDATES)).toThrow(GeminiError);
  });

  it('throws GeminiError(INVALID_RESPONSE) for score out of range', () => {
    const raw = JSON.stringify({
      recommendations: [{ restaurantId: 'r-1', rank: 1, score: 1.5, explanation: 'ok' }],
    });
    expect(() => parseAiResponse(raw, CANDIDATES)).toThrow(GeminiError);
  });

  it('throws GeminiError(INVALID_RESPONSE) for hallucinated restaurant ID', () => {
    const raw = JSON.stringify({
      recommendations: [
        { restaurantId: 'r-1', rank: 1, score: 0.9, explanation: 'ok' },
        { restaurantId: 'HALLUCINATED-ID', rank: 2, score: 0.5, explanation: 'invented' },
      ],
    });
    expect(() => parseAiResponse(raw, CANDIDATES)).toThrow(GeminiError);
    try {
      parseAiResponse(raw, CANDIDATES);
    } catch (e) {
      expect((e as GeminiError).message).toContain('hallucinated');
    }
  });

  it('throws GeminiError(INVALID_RESPONSE) for missing explanation', () => {
    const raw = JSON.stringify({
      recommendations: [{ restaurantId: 'r-1', rank: 1, score: 0.9 }],
    });
    expect(() => parseAiResponse(raw, CANDIDATES)).toThrow(GeminiError);
  });

  it('accepts score of exactly 0 and 1', () => {
    const raw = JSON.stringify({
      recommendations: [
        { restaurantId: 'r-1', rank: 1, score: 1.0, explanation: 'perfect' },
        { restaurantId: 'r-2', rank: 2, score: 0.0, explanation: 'poor' },
      ],
    });
    const result = parseAiResponse(raw, CANDIDATES);
    expect(result.recommendations[0]!.score).toBe(1.0);
    expect(result.recommendations[1]!.score).toBe(0.0);
  });
});
