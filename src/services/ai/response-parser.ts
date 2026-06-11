import { z } from 'zod';

import type { ScoredCandidate } from '@/services/recommendation/types';

import { GeminiError } from './types';

import type { AiRankingResponse } from './types';

// ── Zod schemas ──────────────────────────────────────────────────────────────

const AiRankedItemSchema = z.object({
  restaurantId: z.string().min(1, 'restaurantId must not be empty'),
  rank: z.number({ error: 'rank must be a number' }).int().positive('rank must be positive'),
  score: z
    .number({ error: 'score must be a number' })
    .min(0, 'score must be at least 0')
    .max(1, 'score must be at most 1'),
  explanation: z.string().min(1, 'explanation must not be empty'),
});

const AiRankingResponseSchema = z.object({
  recommendations: z.array(AiRankedItemSchema).min(1, 'recommendations must not be empty'),
});

// ── Parser ───────────────────────────────────────────────────────────────────

/**
 * Parses and validates the raw JSON text returned by Gemini.
 *
 * Validation steps:
 * 1. Parse JSON — throws GeminiError('INVALID_RESPONSE') on parse failure
 * 2. Validate schema with Zod — throws on invalid shape
 * 3. Verify no hallucinated IDs — every restaurantId must exist in candidates
 */
export function parseAiResponse(
  rawText: string,
  candidates: ScoredCandidate[],
): AiRankingResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new GeminiError('Gemini returned non-JSON text', 'INVALID_RESPONSE');
  }

  const result = AiRankingResponseSchema.safeParse(parsed);
  if (!result.success) {
    const msg = result.error.issues
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .join('; ');
    throw new GeminiError(`Gemini response schema validation failed: ${msg}`, 'INVALID_RESPONSE');
  }

  const validIds = new Set(candidates.map((c) => c.restaurant.id));
  const hallucinated = result.data.recommendations
    .map((r) => r.restaurantId)
    .filter((id) => !validIds.has(id));

  if (hallucinated.length > 0) {
    throw new GeminiError(
      `Gemini hallucinated ${hallucinated.length} restaurant ID(s) not in candidates`,
      'INVALID_RESPONSE',
    );
  }

  return result.data;
}
