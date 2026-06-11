import type { ScoredCandidate , RecommendationRequest } from '@/services/recommendation/types';

// ── Gemini error ────────────────────────────────────────────────────────────

export type GeminiErrorCode =
  | 'TIMEOUT'
  | 'RATE_LIMIT'
  | 'API_ERROR'
  | 'INVALID_RESPONSE'
  | 'EMPTY_RESPONSE';

export class GeminiError extends Error {
  constructor(
    message: string,
    public readonly code: GeminiErrorCode,
  ) {
    super(message);
    this.name = 'GeminiError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ── AI ranking types ────────────────────────────────────────────────────────

/** Input handed to the AI ranking stage. */
export interface GeminiRankingInput {
  request: RecommendationRequest;
  candidates: ScoredCandidate[];
  locationDisplay: string;
}

/** A single item in the AI-generated ranking. */
export interface AiRankedItem {
  restaurantId: string;
  rank: number;
  score: number;
  explanation: string;
}

/** Parsed + validated response from the Gemini ranking call. */
export interface AiRankingResponse {
  recommendations: AiRankedItem[];
}

/** Interface for the Gemini service — used for DI and test mocking. */
export interface IGeminiService {
  rankCandidates(input: GeminiRankingInput): Promise<AiRankingResponse>;
}

/** Interface for any TTL cache — used for DI. */
export interface ICache<T> {
  get(key: string): T | null;
  set(key: string, value: T): void;
}

/** Raw JSON shape returned by the Gemini REST API. */
export interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}
