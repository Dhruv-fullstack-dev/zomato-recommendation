import type { GeminiRankingInput } from './types';

/**
 * Builds a structured prompt for Gemini ranking.
 *
 * The prompt instructs Gemini to:
 * - Rank ONLY the provided candidate restaurants by their exact IDs
 * - Never invent restaurants not present in the candidates list
 * - Return a structured JSON object matching AiRankingResponseSchema
 */
export function buildPrompt(input: GeminiRankingInput): string {
  const { request, candidates, locationDisplay } = input;

  const priceRange =
    request.priceMin != null || request.priceMax != null
      ? `₹${request.priceMin ?? 0}–₹${request.priceMax ?? '∞'}`
      : 'any';

  const candidateData = candidates.map((c) => ({
    id: c.restaurant.id,
    name: c.restaurant.name,
    rating: c.restaurant.rating,
    votes: c.restaurant.votes,
    cuisines: c.cuisines,
    costForTwo: c.restaurant.cost_for_two,
    restType: c.restaurant.rest_type,
    compositeScore: c.score.toFixed(3),
  }));

  return `You are a restaurant recommendation expert for Bangalore, India.

Rank the following ${candidates.length} restaurants for a user with these preferences:
- Location: ${locationDisplay}
- Minimum rating: ${request.minRating}
- Cuisine preference: ${request.cuisine ?? 'any'}
- Price range: ${priceRange}

Restaurant candidates:
${JSON.stringify(candidateData, null, 2)}

Return ONLY valid JSON — no markdown, no code blocks, no extra text:
{
  "recommendations": [
    {
      "restaurantId": "<exact id from candidates list>",
      "rank": <integer starting at 1>,
      "score": <float 0.0 to 1.0>,
      "explanation": "<1–2 sentence explanation referencing the restaurant by name>"
    }
  ]
}

Rules:
- Rank ONLY the ${candidates.length} restaurants provided above using their exact id field
- Never invent or add restaurants not present in the list
- Include ALL ${candidates.length} restaurants in the output
- Rank 1 = best match for the user's preferences
- Score: 1.0 = perfect match, 0.0 = poor match
- Explanation must mention the restaurant name and specific qualities that suit the user`;
}
