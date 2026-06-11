import type { Recommendation, RecommendationResponse } from '../types';

/**
 * Stage 5 — Response Formatter.
 *
 * Assembles the final API response from the explained recommendations.
 * Adds a `message` field when the recommendation list is empty.
 */
export function runResponseFormatter(
  recommendations: Recommendation[],
  totalMatches: number,
  aiGenerated = false,
): RecommendationResponse {
  return {
    recommendations,
    totalMatches,
    generatedAt: new Date().toISOString(),
    aiGenerated,
    ...(recommendations.length === 0 ? { message: 'No matching restaurants found' } : {}),
  };
}
