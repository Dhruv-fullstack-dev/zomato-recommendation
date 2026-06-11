import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RestaurantRow } from '@/database/schemas';
import type { CuisineRepository } from '@/repositories/cuisine.repository';
import { runCandidateGenerator } from '@/services/recommendation/stages/candidate-generator';

// ── helpers ──────────────────────────────────────────────────────────────────

function makeRestaurantRow(overrides: Partial<RestaurantRow> = {}): RestaurantRow {
  return {
    id: 'r-1',
    name: 'Test Restaurant',
    location_id: 'loc-1',
    rating: 4.0,
    votes: 100,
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
    ...overrides,
  };
}

function makeDeps(cuisinesMap: Map<string, string[]> = new Map()) {
  return {
    cuisineRepo: {
      findByRestaurantIds: vi.fn().mockResolvedValue(cuisinesMap),
    } as unknown as CuisineRepository,
  };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('runCandidateGenerator', () => {
  let deps: ReturnType<typeof makeDeps>;

  beforeEach(() => {
    deps = makeDeps();
    vi.clearAllMocks();
  });

  it('returns empty array for empty input', async () => {
    const result = await runCandidateGenerator([], deps, { requestedCuisineIds: [] });
    expect(result).toHaveLength(0);
    expect(deps.cuisineRepo.findByRestaurantIds).not.toHaveBeenCalled();
  });

  it('deduplicates by name+location_id', async () => {
    const r1 = makeRestaurantRow({ id: 'r-1', name: 'Foo Bar', location_id: 'loc-1' });
    const r2 = makeRestaurantRow({ id: 'r-2', name: 'Foo Bar', location_id: 'loc-1' }); // duplicate
    const r3 = makeRestaurantRow({ id: 'r-3', name: 'Other Place', location_id: 'loc-1' });

    const result = await runCandidateGenerator([r1, r2, r3], deps, { requestedCuisineIds: [] });

    expect(result).toHaveLength(2);
    const ids = result.map((c) => c.restaurant.id);
    expect(ids).toContain('r-1');
    expect(ids).not.toContain('r-2');
    expect(ids).toContain('r-3');
  });

  it('scores with cuisine_match=1 when cuisine was requested', async () => {
    const r = makeRestaurantRow({ id: 'r-1', rating: 4.0, votes: 100 });
    const cuisinesMap = new Map([['r-1', ['north indian']]]);
    deps = makeDeps(cuisinesMap);

    const [candidate] = await runCandidateGenerator([r], deps, {
      requestedCuisineIds: ['cuisine-id-1'],
    });

    // score = 4.0*0.6 + log(100)*0.2 + 1*0.2
    const expected = 4.0 * 0.6 + Math.log(100) * 0.2 + 0.2;
    expect(candidate!.score).toBeCloseTo(expected, 5);
    expect(candidate!.cuisineMatch).toBe(true);
  });

  it('scores with cuisine_match=0 when no cuisine requested', async () => {
    const r = makeRestaurantRow({ id: 'r-1', rating: 4.0, votes: 100 });
    deps = makeDeps(new Map([['r-1', ['north indian']]]));

    const [candidate] = await runCandidateGenerator([r], deps, { requestedCuisineIds: [] });

    const expected = 4.0 * 0.6 + Math.log(100) * 0.2;
    expect(candidate!.score).toBeCloseTo(expected, 5);
    expect(candidate!.cuisineMatch).toBe(false);
  });

  it('handles votes=0 safely (log(max(1,0)) = 0)', async () => {
    const r = makeRestaurantRow({ id: 'r-1', rating: 4.0, votes: 0 });
    deps = makeDeps(new Map());

    const [candidate] = await runCandidateGenerator([r], deps, { requestedCuisineIds: [] });

    const expected = 4.0 * 0.6 + 0;
    expect(candidate!.score).toBeCloseTo(expected, 5);
  });

  it('sorts descending by score', async () => {
    const low = makeRestaurantRow({ id: 'low', rating: 2.0, votes: 10, name: 'Low' });
    const high = makeRestaurantRow({ id: 'high', rating: 5.0, votes: 1000, name: 'High' });
    deps = makeDeps(new Map());

    const result = await runCandidateGenerator([low, high], deps, { requestedCuisineIds: [] });

    expect(result[0]!.restaurant.id).toBe('high');
    expect(result[1]!.restaurant.id).toBe('low');
  });

  it('truncates to limit', async () => {
    const restaurants = Array.from({ length: 10 }, (_, i) =>
      makeRestaurantRow({ id: `r-${i}`, name: `Restaurant ${i}` }),
    );
    deps = makeDeps(new Map());

    const result = await runCandidateGenerator(restaurants, deps, {
      requestedCuisineIds: [],
      limit: 3,
    });

    expect(result).toHaveLength(3);
  });

  it('attaches cuisines from the batch-fetch map', async () => {
    const r = makeRestaurantRow({ id: 'r-1' });
    deps = makeDeps(new Map([['r-1', ['north indian', 'biryani']]]));

    const [candidate] = await runCandidateGenerator([r], deps, { requestedCuisineIds: [] });

    expect(candidate!.cuisines).toEqual(['north indian', 'biryani']);
  });

  it('assigns empty cuisines for restaurants not in the map', async () => {
    const r = makeRestaurantRow({ id: 'r-1' });
    deps = makeDeps(new Map()); // no cuisines for r-1

    const [candidate] = await runCandidateGenerator([r], deps, { requestedCuisineIds: [] });

    expect(candidate!.cuisines).toEqual([]);
  });
});
