import type { Recommendation, ScoredCandidate } from '../types';

/**
 * Stage 3 — Deterministic Ranker.
 *
 * In Phase 4 the ranking is deterministic: candidates are already sorted by
 * composite score from Stage 2, so this stage simply assigns sequential ranks.
 * Phase 5 will replace this with an LLM-based reranking step.
 */
export function runDeterministicRanker(candidates: ScoredCandidate[]): Omit<Recommendation, 'explanation'>[] {
  return candidates.map((candidate, index) => ({
    rank: index + 1,
    restaurant: candidate.restaurant,
    cuisines: candidate.cuisines,
    score: candidate.score,
  }));
}
