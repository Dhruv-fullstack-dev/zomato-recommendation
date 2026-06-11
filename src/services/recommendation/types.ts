import type { RestaurantRow } from '@/database/schemas';

/** Input to the recommendation pipeline (after Zod validation). */
export interface RecommendationRequest {
  location: string;
  minRating: number;
  cuisine?: string;
  priceMin?: number;
  priceMax?: number;
  limit?: number;
}

/** A scored candidate produced by Stage 2. */
export interface ScoredCandidate {
  restaurant: RestaurantRow;
  cuisines: string[];
  score: number;
  cuisineMatch: boolean;
}

/** A ranked + explained recommendation produced by Stages 3–4. */
export interface Recommendation {
  rank: number;
  restaurant: RestaurantRow;
  cuisines: string[];
  score: number;
  explanation: string;
}

/** Final response shape returned by Stage 5 and the API endpoint. */
export interface RecommendationResponse {
  recommendations: Recommendation[];
  totalMatches: number;
  generatedAt: string;
  /** true when Gemini ranked the results; false for deterministic fallback. */
  aiGenerated: boolean;
  message?: string;
}
