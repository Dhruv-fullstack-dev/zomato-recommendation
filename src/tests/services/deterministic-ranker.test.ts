import { describe, expect, it } from 'vitest';

import { runDeterministicRanker } from '@/services/recommendation/stages/deterministic-ranker';
import type { ScoredCandidate } from '@/services/recommendation/types';

// ── helpers ──────────────────────────────────────────────────────────────────

function makeCandidate(id: string, score: number): ScoredCandidate {
  return {
    score,
    cuisineMatch: false,
    cuisines: [],
    restaurant: {
      id,
      name: `Restaurant ${id}`,
      location_id: 'loc-1',
      rating: 4.0,
      votes: 100,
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

// ── tests ─────────────────────────────────────────────────────────────────────

describe('runDeterministicRanker', () => {
  it('returns empty array for empty input', () => {
    expect(runDeterministicRanker([])).toHaveLength(0);
  });

  it('assigns rank 1 to the first candidate', () => {
    const [first] = runDeterministicRanker([makeCandidate('a', 3.5)]);
    expect(first!.rank).toBe(1);
  });

  it('assigns sequential ranks starting from 1', () => {
    const ranked = runDeterministicRanker([
      makeCandidate('a', 3.5),
      makeCandidate('b', 3.0),
      makeCandidate('c', 2.5),
    ]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it('preserves input order (does not re-sort)', () => {
    const ranked = runDeterministicRanker([
      makeCandidate('first', 1.0),
      makeCandidate('second', 5.0), // higher score but later in input
    ]);
    expect(ranked[0]!.restaurant.id).toBe('first');
    expect(ranked[1]!.restaurant.id).toBe('second');
  });

  it('carries restaurant, cuisines and score fields through', () => {
    const candidate = makeCandidate('x', 4.2);
    candidate.cuisines = ['north indian', 'mughlai'];
    const [ranked] = runDeterministicRanker([candidate]);
    expect(ranked!.restaurant.id).toBe('x');
    expect(ranked!.cuisines).toEqual(['north indian', 'mughlai']);
    expect(ranked!.score).toBe(4.2);
  });
});
