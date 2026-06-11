import type { Recommendation, RecommendationRequest } from '../types';
import type { runDeterministicRanker } from './deterministic-ranker';

type RankedCandidate = ReturnType<typeof runDeterministicRanker>[number];

function getRatingLabel(rating: number): string {
  if (rating >= 4.5) return 'Highly rated';
  if (rating >= 4.0) return 'Well-rated';
  if (rating >= 3.5) return 'Solid';
  return 'Decent';
}

function toTitleCase(str: string): string {
  return str
    .split(' ')
    .map((word) => (word.length > 0 ? word[0]!.toUpperCase() + word.slice(1) : word))
    .join(' ');
}

/**
 * Stage 4 — Explanation Generator.
 *
 * Produces template-based, human-readable explanations for each recommendation.
 * No LLM is used in Phase 4 — Phase 5 will add AI-generated explanations.
 *
 * Example output:
 *   "Highly rated North Indian restaurant in Koramangala with 775 votes and fits your preferred budget."
 */
export function runExplanationGenerator(
  candidates: RankedCandidate[],
  request: RecommendationRequest,
  locationDisplay: string,
): Recommendation[] {
  return candidates.map((candidate) => {
    const { restaurant, cuisines, rank, score } = candidate;

    const ratingLabel = getRatingLabel(restaurant.rating ?? 0);

    const primaryCuisine = cuisines[0] ?? null;
    const cuisineDisplay = primaryCuisine ? toTitleCase(primaryCuisine) : null;
    const restKind = cuisineDisplay ? `${cuisineDisplay} restaurant` : 'restaurant';

    const votes = restaurant.votes ?? 0;
    const votesClause = votes > 0 ? ` with ${votes.toLocaleString()} votes` : '';

    const hasPriceFilter = request.priceMin != null || request.priceMax != null;
    const budgetClause = hasPriceFilter ? ' and fits your preferred budget' : '';

    const explanation = `${ratingLabel} ${restKind} in ${locationDisplay}${votesClause}${budgetClause}.`;

    return { rank, restaurant, cuisines, score, explanation };
  });
}
