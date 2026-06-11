import { RECOMMENDATION_CONFIG } from '@/config/app.config';
import type { RestaurantRow } from '@/database/schemas';
import type { CuisineRepository } from '@/repositories/cuisine.repository';

import type { ScoredCandidate } from '../types';

export interface CandidateGeneratorDeps {
  cuisineRepo: CuisineRepository;
}

export interface CandidateGeneratorOptions {
  /** Non-empty when user specified a cuisine — all Stage 1 results already match it. */
  requestedCuisineIds: string[];
  /** Max candidates to return (default: RECOMMENDATION_CONFIG.maxCandidatesForLlm). */
  limit?: number;
}

export async function runCandidateGenerator(
  restaurants: RestaurantRow[],
  deps: CandidateGeneratorDeps,
  options: CandidateGeneratorOptions,
): Promise<ScoredCandidate[]> {
  if (restaurants.length === 0) return [];

  // Deduplicate by (name lowercased + location_id)
  const seen = new Set<string>();
  const unique: RestaurantRow[] = [];
  for (const r of restaurants) {
    const key = `${r.name.toLowerCase()}::${r.location_id}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(r);
    }
  }

  // Batch-fetch cuisines for all unique candidates in one query
  const cuisinesMap = await deps.cuisineRepo.findByRestaurantIds(unique.map((r) => r.id));

  // cuisine_match = 1 for all when user requested a specific cuisine
  // (Stage 1 already filtered to matching restaurants)
  const cuisineMatch = options.requestedCuisineIds.length > 0;

  const scored: ScoredCandidate[] = unique.map((restaurant) => {
    const cuisines = cuisinesMap.get(restaurant.id) ?? [];
    const rating = restaurant.rating ?? 0;
    const votes = restaurant.votes ?? 0;

    const score =
      rating * 0.6 +
      Math.log(Math.max(1, votes)) * 0.2 +
      (cuisineMatch ? 1 : 0) * 0.2;

    return { restaurant, cuisines, score, cuisineMatch };
  });

  // Sort descending by composite score
  scored.sort((a, b) => b.score - a.score);

  const limit = options.limit ?? RECOMMENDATION_CONFIG.maxCandidatesForLlm;
  return scored.slice(0, limit);
}
