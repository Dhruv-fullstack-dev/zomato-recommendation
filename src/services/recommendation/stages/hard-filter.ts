import { RECOMMENDATION_CONFIG } from '@/config/app.config';
import type { RestaurantRow } from '@/database/schemas';
import { normaliseLocation } from '@/ingestion/cleaners/location.cleaner';
import type { CuisineRepository } from '@/repositories/cuisine.repository';
import type { LocationRepository } from '@/repositories/location.repository';
import type { RestaurantRepository } from '@/repositories/restaurant.repository';

import type { RecommendationRequest } from '../types';

export interface HardFilterDeps {
  locationRepo: LocationRepository;
  cuisineRepo: CuisineRepository;
  restaurantRepo: RestaurantRepository;
}

export interface HardFilterResult {
  restaurants: RestaurantRow[];
  locationId: string | null;
  locationDisplay: string;
  cuisineIds: string[];
  totalMatches: number;
}

export async function runHardFilter(
  request: RecommendationRequest,
  deps: HardFilterDeps,
): Promise<HardFilterResult> {
  const normalizedLocation = normaliseLocation(request.location);

  const locationRow = await deps.locationRepo.findByName(normalizedLocation);
  if (!locationRow) {
    return {
      restaurants: [],
      locationId: null,
      locationDisplay: request.location,
      cuisineIds: [],
      totalMatches: 0,
    };
  }

  const cuisineIds: string[] = [];
  if (request.cuisine) {
    const normalizedCuisine = request.cuisine.toLowerCase().trim();
    const cuisineRow = await deps.cuisineRepo.findByName(normalizedCuisine);
    if (cuisineRow) {
      cuisineIds.push(cuisineRow.id);
    }
    // cuisine specified but not found → cuisineIds stays empty
    // filter will produce 0 rows (correct behaviour for unknown cuisine)
  }

  const restaurants = await deps.restaurantRepo.filter({
    locationId: locationRow.id,
    minRating: request.minRating,
    cuisineIds: cuisineIds.length > 0 ? cuisineIds : undefined,
    costMin: request.priceMin,
    costMax: request.priceMax,
    limit: RECOMMENDATION_CONFIG.maxHardFilterResults,
    offset: 0,
  });

  return {
    restaurants,
    locationId: locationRow.id,
    locationDisplay: locationRow.display_name,
    cuisineIds,
    totalMatches: restaurants.length,
  };
}
