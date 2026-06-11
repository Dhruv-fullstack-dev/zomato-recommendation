import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { LocationRow } from '@/database/schemas';
import type { CuisineRepository } from '@/repositories/cuisine.repository';
import type { LocationRepository } from '@/repositories/location.repository';
import type { RestaurantRepository } from '@/repositories/restaurant.repository';
import { runHardFilter } from '@/services/recommendation/stages/hard-filter';
import type { RecommendationRequest } from '@/services/recommendation/types';

// ── helpers ──────────────────────────────────────────────────────────────────

function makeLocationRow(overrides: Partial<LocationRow> = {}): LocationRow {
  return {
    id: 'loc-1',
    name_normalized: 'koramangala',
    display_name: 'Koramangala',
    city: 'Bangalore',
    created_at: new Date(),
    ...overrides,
  };
}

function makeRestaurantRow(id = 'r-1') {
  return {
    id,
    name: 'Test Restaurant',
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
  };
}

function makeDeps() {
  return {
    locationRepo: {
      findByName: vi.fn(),
    } as unknown as LocationRepository,
    cuisineRepo: {
      findByName: vi.fn(),
    } as unknown as CuisineRepository,
    restaurantRepo: {
      filter: vi.fn(),
    } as unknown as RestaurantRepository,
  };
}

const BASE_REQUEST: RecommendationRequest = {
  location: 'Koramangala',
  minRating: 4.0,
};

// ── tests ─────────────────────────────────────────────────────────────────────

describe('runHardFilter', () => {
  let deps: ReturnType<typeof makeDeps>;

  beforeEach(() => {
    deps = makeDeps();
    vi.clearAllMocks();
  });

  it('returns empty result when location is not found in DB', async () => {
    vi.mocked(deps.locationRepo.findByName).mockResolvedValue(null);

    const result = await runHardFilter(BASE_REQUEST, deps);

    expect(result.restaurants).toHaveLength(0);
    expect(result.locationId).toBeNull();
    expect(result.totalMatches).toBe(0);
    expect(deps.restaurantRepo.filter).not.toHaveBeenCalled();
  });

  it('returns restaurants when location is found', async () => {
    vi.mocked(deps.locationRepo.findByName).mockResolvedValue(makeLocationRow());
    const rows = [makeRestaurantRow()];
    vi.mocked(deps.restaurantRepo.filter).mockResolvedValue(rows);

    const result = await runHardFilter(BASE_REQUEST, deps);

    expect(result.restaurants).toHaveLength(1);
    expect(result.locationId).toBe('loc-1');
    expect(result.locationDisplay).toBe('Koramangala');
    expect(result.totalMatches).toBe(1);
  });

  it('normalises location input before DB lookup', async () => {
    vi.mocked(deps.locationRepo.findByName).mockResolvedValue(makeLocationRow());
    vi.mocked(deps.restaurantRepo.filter).mockResolvedValue([]);

    await runHardFilter({ ...BASE_REQUEST, location: '  Koramangala  ' }, deps);

    expect(deps.locationRepo.findByName).toHaveBeenCalledWith('koramangala');
  });

  it('includes cuisineIds when cuisine is found', async () => {
    vi.mocked(deps.locationRepo.findByName).mockResolvedValue(makeLocationRow());
    vi.mocked(deps.cuisineRepo.findByName).mockResolvedValue({
      id: 'cuisine-1',
      name_normalized: 'north indian',
      display_name: 'North Indian',
      created_at: new Date(),
    });
    vi.mocked(deps.restaurantRepo.filter).mockResolvedValue([makeRestaurantRow()]);

    const result = await runHardFilter({ ...BASE_REQUEST, cuisine: 'North Indian' }, deps);

    expect(result.cuisineIds).toContain('cuisine-1');
    expect(deps.restaurantRepo.filter).toHaveBeenCalledWith(
      expect.objectContaining({ cuisineIds: ['cuisine-1'] }),
    );
  });

  it('proceeds with no cuisine match when cuisine is unknown', async () => {
    vi.mocked(deps.locationRepo.findByName).mockResolvedValue(makeLocationRow());
    vi.mocked(deps.cuisineRepo.findByName).mockResolvedValue(null);
    vi.mocked(deps.restaurantRepo.filter).mockResolvedValue([]);

    const result = await runHardFilter({ ...BASE_REQUEST, cuisine: 'UnknownCuisine' }, deps);

    expect(result.cuisineIds).toHaveLength(0);
    // filter is still called — it will produce 0 rows from the DB
    expect(deps.restaurantRepo.filter).toHaveBeenCalled();
  });

  it('passes price range to filter when provided', async () => {
    vi.mocked(deps.locationRepo.findByName).mockResolvedValue(makeLocationRow());
    vi.mocked(deps.restaurantRepo.filter).mockResolvedValue([]);

    await runHardFilter({ ...BASE_REQUEST, priceMin: 200, priceMax: 800 }, deps);

    expect(deps.restaurantRepo.filter).toHaveBeenCalledWith(
      expect.objectContaining({ costMin: 200, costMax: 800 }),
    );
  });
});
