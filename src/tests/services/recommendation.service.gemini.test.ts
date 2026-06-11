import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { LocationRow, RestaurantRow } from '@/database/schemas';
import type { CuisineRepository } from '@/repositories/cuisine.repository';
import type { LocationRepository } from '@/repositories/location.repository';
import type { RestaurantRepository } from '@/repositories/restaurant.repository';
import { InMemoryCache } from '@/services/ai/cache';
import { GeminiError } from '@/services/ai/types';
import type { IGeminiService } from '@/services/ai/types';
import { RecommendationService } from '@/services/recommendation/recommendation.service';
import type { RecommendationRequest, RecommendationResponse } from '@/services/recommendation/types';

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
    name: `Restaurant ${id}`,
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

function makeRepos() {
  return {
    locationRepo: {
      findByName: vi.fn().mockResolvedValue(makeLocationRow()),
    } as unknown as LocationRepository,
    cuisineRepo: {
      findByName: vi.fn().mockResolvedValue(null),
      findByRestaurantIds: vi.fn().mockResolvedValue(new Map([['r-1', ['north indian']]])),
    } as unknown as CuisineRepository,
    restaurantRepo: {
      filter: vi.fn().mockResolvedValue([makeRestaurantRow()]),
    } as unknown as RestaurantRepository,
  };
}

function makeGeminiService(
  resolveWith?: { restaurantId: string; rank: number; score: number; explanation: string },
  rejectWith?: Error,
): IGeminiService {
  return {
    rankCandidates: resolveWith
      ? vi.fn().mockResolvedValue({ recommendations: [resolveWith] })
      : vi.fn().mockRejectedValue(rejectWith ?? new Error('gemini error')),
  };
}

const BASE_REQUEST: RecommendationRequest = {
  location: 'Koramangala',
  minRating: 4.0,
};

// ── tests ─────────────────────────────────────────────────────────────────────

describe('RecommendationService — Gemini integration', () => {
  let repos: ReturnType<typeof makeRepos>;

  beforeEach(() => {
    repos = makeRepos();
    vi.clearAllMocks();
  });

  it('returns aiGenerated:true when Gemini succeeds', async () => {
    const gemini = makeGeminiService({ restaurantId: 'r-1', rank: 1, score: 0.9, explanation: 'Excellent' });
    const service = new RecommendationService(
      repos.locationRepo, repos.cuisineRepo, repos.restaurantRepo, gemini,
    );

    const result = await service.getRecommendations(BASE_REQUEST);

    expect(result.aiGenerated).toBe(true);
    expect(result.recommendations[0]!.explanation).toBe('Excellent');
    expect(result.recommendations[0]!.score).toBe(0.9);
    expect(result.recommendations[0]!.rank).toBe(1);
  });

  it('uses Gemini explanation over template when AI succeeds', async () => {
    const gemini = makeGeminiService({ restaurantId: 'r-1', rank: 1, score: 0.95, explanation: 'Best biryani in town' });
    const service = new RecommendationService(
      repos.locationRepo, repos.cuisineRepo, repos.restaurantRepo, gemini,
    );

    const result = await service.getRecommendations(BASE_REQUEST);

    expect(result.recommendations[0]!.explanation).toBe('Best biryani in town');
  });

  it('falls back to deterministic and aiGenerated:false on GeminiError', async () => {
    const gemini = makeGeminiService(
      undefined,
      new GeminiError('timeout', 'TIMEOUT'),
    );
    const service = new RecommendationService(
      repos.locationRepo, repos.cuisineRepo, repos.restaurantRepo, gemini,
    );

    const result = await service.getRecommendations(BASE_REQUEST);

    expect(result.aiGenerated).toBe(false);
    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0]!.explanation).toBeTruthy();
  });

  it('falls back to deterministic on generic network error', async () => {
    const gemini = makeGeminiService(undefined, new Error('network failure'));
    const service = new RecommendationService(
      repos.locationRepo, repos.cuisineRepo, repos.restaurantRepo, gemini,
    );

    const result = await service.getRecommendations(BASE_REQUEST);

    expect(result.aiGenerated).toBe(false);
    expect(result.recommendations).toHaveLength(1);
  });

  it('returns aiGenerated:false when no GeminiService is provided', async () => {
    const service = new RecommendationService(
      repos.locationRepo, repos.cuisineRepo, repos.restaurantRepo,
    );

    const result = await service.getRecommendations(BASE_REQUEST);

    expect(result.aiGenerated).toBe(false);
  });

  describe('Cache behaviour', () => {
    it('returns cached response without calling repos on cache hit', async () => {
      const cache = new InMemoryCache<RecommendationResponse>(60_000);
      const cachedResponse: RecommendationResponse = {
        recommendations: [],
        totalMatches: 0,
        generatedAt: '2026-01-01T00:00:00.000Z',
        aiGenerated: true,
        message: 'No matching restaurants found',
      };
      cache.set('koramangala|4|||', cachedResponse);

      const service = new RecommendationService(
        repos.locationRepo, repos.cuisineRepo, repos.restaurantRepo,
        undefined, cache,
      );

      const result = await service.getRecommendations(BASE_REQUEST);

      expect(result).toBe(cachedResponse);
      expect(repos.restaurantRepo.filter).not.toHaveBeenCalled();
    });

    it('stores response in cache after a cache miss', async () => {
      const cache = new InMemoryCache<RecommendationResponse>(60_000);
      const service = new RecommendationService(
        repos.locationRepo, repos.cuisineRepo, repos.restaurantRepo,
        undefined, cache,
      );

      await service.getRecommendations(BASE_REQUEST);

      const cacheKey = 'koramangala|4|||';
      expect(cache.get(cacheKey)).not.toBeNull();
    });

    it('different locations get different cache entries', async () => {
      const cache = new InMemoryCache<RecommendationResponse>(60_000);
      const service = new RecommendationService(
        repos.locationRepo, repos.cuisineRepo, repos.restaurantRepo,
        undefined, cache,
      );

      await service.getRecommendations(BASE_REQUEST);
      await service.getRecommendations({ ...BASE_REQUEST, location: 'Indiranagar' });

      expect(cache.size).toBe(2);
    });
  });
});
