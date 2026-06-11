/**
 * Integration tests for the full recommendation pipeline.
 *
 * Uses real RecommendationService + real stage implementations.
 * Mocks only repositories (DB edge) and the Gemini service (network edge).
 * Validates that all 5 stages interact correctly end-to-end.
 */

import { describe, expect, it, vi } from 'vitest';

import { InMemoryCache } from '@/services/ai/cache';
import { GeminiError } from '@/services/ai/types';
import { RecommendationService } from '@/services/recommendation/recommendation.service';
import type { RecommendationResponse } from '@/services/recommendation/types';

import { LOCATION_KORAMANGALA } from '../fixtures/locations.fixture';
import { CUISINE_MAP, RESTAURANT_FIXTURES } from '../fixtures/restaurants.fixture';
import { makeCuisineRepoMock, makeLocationRepoMock, makeRestaurantRepoMock } from '../mocks/database.mock';
import { makeGeminiMock } from '../mocks/gemini.mock';

function makeService(options: {
  withGemini?: boolean;
  withCache?: boolean;
  restaurants?: typeof RESTAURANT_FIXTURES;
} = {}) {
  const { withGemini = false, withCache = false, restaurants = RESTAURANT_FIXTURES } = options;

  const locationRepo = makeLocationRepoMock(LOCATION_KORAMANGALA);
  const restaurantRepo = makeRestaurantRepoMock(restaurants);
  const cuisineRepo = makeCuisineRepoMock(CUISINE_MAP);
  const gemini = withGemini ? makeGeminiMock() : undefined;
  const cache = withCache ? new InMemoryCache<RecommendationResponse>(60_000) : undefined;

  const service = new RecommendationService(
    locationRepo,
    cuisineRepo,
    restaurantRepo,
    gemini,
    cache,
  );

  return { service, locationRepo, restaurantRepo, cuisineRepo, gemini, cache };
}

describe('Recommendation pipeline — deterministic path', () => {
  it('returns a valid response for a basic request', async () => {
    const { service } = makeService();
    const result = await service.getRecommendations({ location: 'Koramangala', minRating: 4.0 });
    expect(result.recommendations).toBeInstanceOf(Array);
    expect(result.totalMatches).toBe(3);
    expect(result.aiGenerated).toBe(false);
    expect(result.generatedAt).toBeTruthy();
  });

  it('recommendations contain required fields', async () => {
    const { service } = makeService();
    const result = await service.getRecommendations({ location: 'Koramangala', minRating: 4.0 });
    for (const rec of result.recommendations) {
      expect(rec).toHaveProperty('restaurant');
      expect(rec.restaurant).toHaveProperty('id');
      expect(rec.restaurant).toHaveProperty('name');
      expect(rec.restaurant).toHaveProperty('rating');
      expect(rec).toHaveProperty('rank');
      expect(rec).toHaveProperty('explanation');
      expect(rec).toHaveProperty('cuisines');
    }
  });

  it('respects the limit parameter', async () => {
    const { service } = makeService();
    const result = await service.getRecommendations({
      location: 'Koramangala',
      minRating: 4.0,
      limit: 2,
    });
    expect(result.recommendations.length).toBeLessThanOrEqual(2);
  });

  it('returns empty state when no restaurants found', async () => {
    const { service } = makeService({ restaurants: [] });
    const result = await service.getRecommendations({ location: 'Koramangala', minRating: 4.0 });
    expect(result.recommendations).toHaveLength(0);
    expect(result.totalMatches).toBe(0);
    expect(result.message).toBe('No matching restaurants found');
  });

  it('returns empty state when location not found', async () => {
    const locationRepo = makeLocationRepoMock(null);
    const restaurantRepo = makeRestaurantRepoMock(RESTAURANT_FIXTURES);
    const cuisineRepo = makeCuisineRepoMock();
    const service = new RecommendationService(locationRepo, cuisineRepo, restaurantRepo);
    const result = await service.getRecommendations({ location: 'Unknown', minRating: 4.0 });
    expect(result.recommendations).toHaveLength(0);
    expect(result.message).toBe('No matching restaurants found');
  });
});

describe('Recommendation pipeline — Gemini AI path', () => {
  it('returns aiGenerated:true when Gemini succeeds', async () => {
    const { service } = makeService({ withGemini: true });
    const result = await service.getRecommendations({ location: 'Koramangala', minRating: 4.0 });
    expect(result.aiGenerated).toBe(true);
  });

  it('falls back to deterministic on GeminiError TIMEOUT', async () => {
    const locationRepo = makeLocationRepoMock(LOCATION_KORAMANGALA);
    const restaurantRepo = makeRestaurantRepoMock(RESTAURANT_FIXTURES);
    const cuisineRepo = makeCuisineRepoMock(CUISINE_MAP);
    const failingGemini = {
      rankCandidates: vi.fn().mockRejectedValue(new GeminiError('timeout', 'TIMEOUT')),
    };
    const service = new RecommendationService(locationRepo, cuisineRepo, restaurantRepo, failingGemini);
    const result = await service.getRecommendations({ location: 'Koramangala', minRating: 4.0 });
    expect(result.aiGenerated).toBe(false);
    expect(result.recommendations.length).toBeGreaterThan(0);
  });

  it('falls back to deterministic on rate limit error', async () => {
    const locationRepo = makeLocationRepoMock(LOCATION_KORAMANGALA);
    const restaurantRepo = makeRestaurantRepoMock(RESTAURANT_FIXTURES);
    const cuisineRepo = makeCuisineRepoMock(CUISINE_MAP);
    const rateLimitedGemini = {
      rankCandidates: vi.fn().mockRejectedValue(new GeminiError('rate limit', 'RATE_LIMIT')),
    };
    const service = new RecommendationService(locationRepo, cuisineRepo, restaurantRepo, rateLimitedGemini);
    const result = await service.getRecommendations({ location: 'Koramangala', minRating: 4.0 });
    expect(result.aiGenerated).toBe(false);
  });
});

describe('Recommendation pipeline — cache integration', () => {
  it('returns the same response on cache hit', async () => {
    const { service } = makeService({ withCache: true });
    const req = { location: 'Koramangala', minRating: 4.0 };
    const first = await service.getRecommendations(req);
    const second = await service.getRecommendations(req);
    expect(second.recommendations).toEqual(first.recommendations);
    expect(second.totalMatches).toBe(first.totalMatches);
  });

  it('does not call the DB on a cache hit', async () => {
    const { service, restaurantRepo } = makeService({ withCache: true });
    const req = { location: 'Koramangala', minRating: 4.0 };
    await service.getRecommendations(req);
    await service.getRecommendations(req);
    expect(restaurantRepo.filter).toHaveBeenCalledTimes(1);
  });

  it('uses separate cache entries for different locations', async () => {
    const locationRepo = makeLocationRepoMock(LOCATION_KORAMANGALA);
    const restaurantRepo = makeRestaurantRepoMock(RESTAURANT_FIXTURES);
    const cuisineRepo = makeCuisineRepoMock(CUISINE_MAP);
    const cache = new InMemoryCache<RecommendationResponse>(60_000);
    const service = new RecommendationService(locationRepo, cuisineRepo, restaurantRepo, undefined, cache);

    await service.getRecommendations({ location: 'Koramangala', minRating: 4.0 });
    await service.getRecommendations({ location: 'Indiranagar', minRating: 4.0 });

    expect(restaurantRepo.filter).toHaveBeenCalledTimes(2);
  });
});
