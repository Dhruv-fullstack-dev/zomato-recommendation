import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { LocationRow, RestaurantRow } from '@/database/schemas';
import type { CuisineRepository } from '@/repositories/cuisine.repository';
import type { LocationRepository } from '@/repositories/location.repository';
import type { RestaurantRepository } from '@/repositories/restaurant.repository';
import { RecommendationService } from '@/services/recommendation/recommendation.service';
import type { RecommendationRequest } from '@/services/recommendation/types';

// ── helpers ──────────────────────────────────────────────────────────────────

function makeLocationRow(): LocationRow {
  return {
    id: 'loc-1',
    name_normalized: 'koramangala',
    display_name: 'Koramangala',
    city: 'Bangalore',
    created_at: new Date(),
  };
}

function makeRestaurantRow(id = 'r-1'): RestaurantRow {
  return {
    id,
    name: 'Spice Garden',
    location_id: 'loc-1',
    rating: 4.3,
    votes: 500,
    cost_for_two: 600,
    cost_min: null,
    cost_max: null,
    rest_type: 'Casual Dining',
    dish_liked: null,
    online_order: true,
    book_table: false,
    address: '123 Main St',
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

function makeRepos() {
  return {
    locationRepo: {
      findByName: vi.fn(),
    } as unknown as LocationRepository,
    cuisineRepo: {
      findByName: vi.fn(),
      findByRestaurantIds: vi.fn().mockResolvedValue(new Map()),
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

describe('RecommendationService.getRecommendations()', () => {
  let repos: ReturnType<typeof makeRepos>;
  let service: RecommendationService;

  beforeEach(() => {
    repos = makeRepos();
    service = new RecommendationService(
      repos.locationRepo,
      repos.cuisineRepo,
      repos.restaurantRepo,
    );
    vi.clearAllMocks();
  });

  it('returns empty result with message when location not found', async () => {
    vi.mocked(repos.locationRepo.findByName).mockResolvedValue(null);

    const result = await service.getRecommendations(BASE_REQUEST);

    expect(result.recommendations).toHaveLength(0);
    expect(result.totalMatches).toBe(0);
    expect(result.message).toBe('No matching restaurants found');
    expect(result.aiGenerated).toBe(false);
  });

  it('returns empty result when no restaurants match filter', async () => {
    vi.mocked(repos.locationRepo.findByName).mockResolvedValue(makeLocationRow());
    vi.mocked(repos.restaurantRepo.filter).mockResolvedValue([]);

    const result = await service.getRecommendations(BASE_REQUEST);

    expect(result.recommendations).toHaveLength(0);
    expect(result.message).toBe('No matching restaurants found');
  });

  it('returns recommendations when restaurants are found', async () => {
    vi.mocked(repos.locationRepo.findByName).mockResolvedValue(makeLocationRow());
    vi.mocked(repos.restaurantRepo.filter).mockResolvedValue([makeRestaurantRow()]);
    vi.mocked(repos.cuisineRepo.findByRestaurantIds).mockResolvedValue(
      new Map([['r-1', ['north indian']]]),
    );

    const result = await service.getRecommendations(BASE_REQUEST);

    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0]!.rank).toBe(1);
    expect(result.recommendations[0]!.explanation).toBeTruthy();
    expect(result.aiGenerated).toBe(false);
    expect(result.generatedAt).toBeTruthy();
    expect(result.message).toBeUndefined();
  });

  it('totalMatches reflects DB result count before truncation', async () => {
    const rows = Array.from({ length: 5 }, (_, i) => ({
      ...makeRestaurantRow(`r-${i}`),
      name: `Restaurant ${i}`,  // unique names so deduplication doesn't collapse them
    }));
    vi.mocked(repos.locationRepo.findByName).mockResolvedValue(makeLocationRow());
    vi.mocked(repos.restaurantRepo.filter).mockResolvedValue(rows);
    vi.mocked(repos.cuisineRepo.findByRestaurantIds).mockResolvedValue(new Map());

    const result = await service.getRecommendations({ ...BASE_REQUEST, limit: 2 });

    expect(result.totalMatches).toBe(5);
    expect(result.recommendations).toHaveLength(2);
  });

  it('includes explanation string in each recommendation', async () => {
    vi.mocked(repos.locationRepo.findByName).mockResolvedValue(makeLocationRow());
    vi.mocked(repos.restaurantRepo.filter).mockResolvedValue([makeRestaurantRow()]);
    vi.mocked(repos.cuisineRepo.findByRestaurantIds).mockResolvedValue(new Map());

    const result = await service.getRecommendations(BASE_REQUEST);

    expect(result.recommendations[0]!.explanation).toContain('Koramangala');
  });

  it('passes cuisine filter through the pipeline', async () => {
    vi.mocked(repos.locationRepo.findByName).mockResolvedValue(makeLocationRow());
    vi.mocked(repos.cuisineRepo.findByName).mockResolvedValue({
      id: 'c-1',
      name_normalized: 'north indian',
      display_name: 'North Indian',
      created_at: new Date(),
    });
    vi.mocked(repos.restaurantRepo.filter).mockResolvedValue([makeRestaurantRow()]);
    vi.mocked(repos.cuisineRepo.findByRestaurantIds).mockResolvedValue(
      new Map([['r-1', ['north indian']]]),
    );

    await service.getRecommendations({ ...BASE_REQUEST, cuisine: 'North Indian' });

    expect(repos.restaurantRepo.filter).toHaveBeenCalledWith(
      expect.objectContaining({ cuisineIds: ['c-1'] }),
    );
  });
});
