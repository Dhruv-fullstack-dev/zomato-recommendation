import type { CuisineRepository } from '@/repositories/cuisine.repository';
import type { LocationRepository } from '@/repositories/location.repository';
import type { RestaurantRepository } from '@/repositories/restaurant.repository';
import type { ICache, IGeminiService , AiRankingResponse } from '@/services/ai/types';


import { runCandidateGenerator } from './stages/candidate-generator';
import { runDeterministicRanker } from './stages/deterministic-ranker';
import { runExplanationGenerator } from './stages/explanation-generator';
import { runHardFilter } from './stages/hard-filter';
import { runResponseFormatter } from './stages/response-formatter';

import type {
  Recommendation,
  RecommendationRequest,
  RecommendationResponse,
  ScoredCandidate,
} from './types';

export class RecommendationService {
  constructor(
    private readonly locationRepo: LocationRepository,
    private readonly cuisineRepo: CuisineRepository,
    private readonly restaurantRepo: RestaurantRepository,
    private readonly geminiService?: IGeminiService,
    private readonly cache?: ICache<RecommendationResponse>,
  ) {}

  async getRecommendations(request: RecommendationRequest): Promise<RecommendationResponse> {
    const cacheKey = buildCacheKey(request);

    if (this.cache) {
      const cached = this.cache.get(cacheKey);
      if (cached) return cached;
    }

    // Stage 1: Hard Filter — location + rating + cuisine + price from DB
    const filterResult = await runHardFilter(request, {
      locationRepo: this.locationRepo,
      cuisineRepo: this.cuisineRepo,
      restaurantRepo: this.restaurantRepo,
    });

    if (filterResult.restaurants.length === 0) {
      return runResponseFormatter([], filterResult.totalMatches, false);
    }

    // Stage 2: Candidate Generation — dedupe, score, sort, truncate
    const candidates = await runCandidateGenerator(
      filterResult.restaurants,
      { cuisineRepo: this.cuisineRepo },
      {
        requestedCuisineIds: filterResult.cuisineIds,
        limit: request.limit,
      },
    );

    let recommendations: Recommendation[];
    let aiGenerated = false;

    // Stage 3: AI ranking (Phase 5) or deterministic fallback (Phase 4)
    if (this.geminiService && candidates.length > 0) {
      try {
        const aiResult = await this.geminiService.rankCandidates({
          request,
          candidates,
          locationDisplay: filterResult.locationDisplay,
        });
        recommendations = mapAiRanking(aiResult, candidates);
        aiGenerated = true;
      } catch {
        // Any Gemini failure — timeout, rate limit, invalid response — falls back
        const ranked = runDeterministicRanker(candidates);
        recommendations = runExplanationGenerator(ranked, request, filterResult.locationDisplay);
        aiGenerated = false;
      }
    } else {
      const ranked = runDeterministicRanker(candidates);
      recommendations = runExplanationGenerator(ranked, request, filterResult.locationDisplay);
      aiGenerated = false;
    }

    const response = runResponseFormatter(recommendations, filterResult.totalMatches, aiGenerated);

    if (this.cache) {
      this.cache.set(cacheKey, response);
    }

    return response;
  }
}

/** Cache key: location|minRating|cuisine|priceMin|priceMax — limit excluded intentionally. */
function buildCacheKey(request: RecommendationRequest): string {
  return [
    request.location.toLowerCase().trim(),
    String(request.minRating),
    (request.cuisine ?? '').toLowerCase().trim(),
    String(request.priceMin ?? ''),
    String(request.priceMax ?? ''),
  ].join('|');
}

/** Maps an AI ranking result back to Recommendation[], preserving AI scores and explanations. */
function mapAiRanking(
  aiResult: AiRankingResponse,
  candidates: ScoredCandidate[],
): Recommendation[] {
  const candidateMap = new Map(candidates.map((c) => [c.restaurant.id, c]));

  return aiResult.recommendations
    .sort((a, b) => a.rank - b.rank)
    .map((item) => {
      const candidate = candidateMap.get(item.restaurantId);
      if (!candidate) return null;
      return {
        rank: item.rank,
        restaurant: candidate.restaurant,
        cuisines: candidate.cuisines,
        score: item.score,
        explanation: item.explanation,
      };
    })
    .filter((r): r is Recommendation => r !== null);
}
