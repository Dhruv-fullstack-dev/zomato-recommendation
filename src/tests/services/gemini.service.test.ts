import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GeminiService } from '@/services/ai/gemini.service';
import { GeminiError } from '@/services/ai/types';
import type { GeminiRankingInput } from '@/services/ai/types';
import type { RecommendationRequest } from '@/services/recommendation/types';

// ── helpers ──────────────────────────────────────────────────────────────────

function makeService() {
  return new GeminiService({ apiKey: 'test-key', model: 'gemini-2.0-flash', timeoutMs: 500 });
}

function makeInput(): GeminiRankingInput {
  const request: RecommendationRequest = { location: 'Koramangala', minRating: 4.0 };
  const candidate = {
    score: 3.5,
    cuisineMatch: true,
    cuisines: ['north indian'],
    restaurant: {
      id: 'r-1',
      name: 'Spice Garden',
      location_id: 'loc-1',
      rating: 4.2,
      votes: 300,
      cost_for_two: 600,
      cost_min: null,
      cost_max: null,
      rest_type: 'Casual Dining',
      dish_liked: null,
      online_order: true,
      book_table: false,
      address: null,
      phone: null,
      url: null,
      listed_in_type: null,
      listed_in_city: null,
      reviews_raw: null,
      menu_raw: null,
      ingested_at: new Date(),
      created_at: new Date(),
      updated_at: new Date(),
    },
  };
  return { request, candidates: [candidate], locationDisplay: 'Koramangala' };
}

function makeGoodApiResponse(restaurantId = 'r-1') {
  return {
    candidates: [{
      content: {
        parts: [{
          text: JSON.stringify({
            recommendations: [
              { restaurantId, rank: 1, score: 0.9, explanation: 'Excellent North Indian food' },
            ],
          }),
        }],
      },
    }],
  };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('GeminiService', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('throws ConfigurationError when apiKey is empty', () => {
    expect(() => new GeminiService({ apiKey: '', model: 'gemini-2.0-flash' })).toThrow();
  });

  describe('rankCandidates()', () => {
    it('returns AI ranking on successful API response', async () => {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => makeGoodApiResponse(),
      } as Response);

      const service = makeService();
      const result = await service.rankCandidates(makeInput());

      expect(result.recommendations[0]!.restaurantId).toBe('r-1');
      expect(result.recommendations[0]!.rank).toBe(1);
      expect(result.recommendations[0]!.explanation).toBe('Excellent North Indian food');
    });

    it('calls the Gemini REST endpoint with correct URL', async () => {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => makeGoodApiResponse(),
      } as Response);

      const service = makeService();
      await service.rankCandidates(makeInput());

      const [url] = vi.mocked(fetch).mock.calls[0]!;
      expect(String(url)).toContain('generativelanguage.googleapis.com');
      expect(String(url)).toContain('gemini-2.0-flash');
      expect(String(url)).toContain('test-key');
    });

    it('throws GeminiError(RATE_LIMIT) on HTTP 429', async () => {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({}),
      } as Response);

      const service = makeService();
      await expect(service.rankCandidates(makeInput())).rejects.toMatchObject({
        code: 'RATE_LIMIT',
      });
    });

    it('throws GeminiError(API_ERROR) on other HTTP errors', async () => {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({}),
      } as Response);

      const service = makeService();
      await expect(service.rankCandidates(makeInput())).rejects.toMatchObject({
        code: 'API_ERROR',
      });
    });

    it('throws GeminiError(EMPTY_RESPONSE) when API returns no text', async () => {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ candidates: [] }),
      } as Response);

      const service = makeService();
      await expect(service.rankCandidates(makeInput())).rejects.toMatchObject({
        code: 'EMPTY_RESPONSE',
      });
    });

    it('throws GeminiError(TIMEOUT) when fetch is aborted', async () => {
      vi.mocked(fetch).mockImplementationOnce(() => {
        const err = new Error('The operation was aborted');
        err.name = 'AbortError';
        return Promise.reject(err);
      });

      const service = new GeminiService({
        apiKey: 'test-key',
        model: 'gemini-2.0-flash',
        timeoutMs: 100,
      });
      await expect(service.rankCandidates(makeInput())).rejects.toMatchObject({
        code: 'TIMEOUT',
      });
    });

    it('throws GeminiError(INVALID_RESPONSE) when Gemini returns invalid JSON', async () => {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'not valid json' }] } }],
        }),
      } as Response);

      const service = makeService();
      await expect(service.rankCandidates(makeInput())).rejects.toBeInstanceOf(GeminiError);
    });

    it('wraps unexpected fetch errors as GeminiError(API_ERROR)', async () => {
      vi.mocked(fetch).mockRejectedValueOnce(new Error('network failure'));

      const service = makeService();
      await expect(service.rankCandidates(makeInput())).rejects.toMatchObject({
        code: 'API_ERROR',
      });
    });
  });
});
