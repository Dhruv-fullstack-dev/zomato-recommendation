import { vi } from 'vitest';

import { GeminiError } from '@/services/ai/types';
import type { IGeminiService } from '@/services/ai/types';

export function makeGeminiMock(
  overrides: Partial<IGeminiService> = {},
): IGeminiService {
  return {
    rankCandidates: vi.fn().mockResolvedValue({
      recommendations: [
        { restaurantId: 'r-1', rank: 1, score: 0.95, explanation: 'Top-rated North Indian in Koramangala.' },
        { restaurantId: 'r-2', rank: 2, score: 0.82, explanation: 'Popular biryani spot.' },
      ],
    }),
    ...overrides,
  };
}

export function makeFailingGeminiMock(): IGeminiService {
  return {
    rankCandidates: vi.fn().mockRejectedValue(new GeminiError('timeout', 'TIMEOUT')),
  };
}
