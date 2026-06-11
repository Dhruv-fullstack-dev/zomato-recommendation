/**
 * POST /api/recommendations
 *
 * Accepts a recommendation request and runs it through the 5-stage pipeline:
 *   Stage 1 — Hard Filter (DB)
 *   Stage 2 — Candidate Generation (score + dedupe)
 *   Stage 3 — Gemini AI Ranking (Phase 5) with deterministic fallback
 *   Stage 4 — Explanation Generation
 *   Stage 5 — Response Formatting
 *
 * When GEMINI_API_KEY is set:  { aiGenerated: true }
 * When Gemini unavailable:     { aiGenerated: false } (deterministic fallback)
 * When GEMINI_API_KEY absent:  { aiGenerated: false } (deterministic path)
 *
 * Request body (JSON):
 *   { location, minRating, cuisine?, priceMin?, priceMax?, limit? }
 */

import { type NextRequest, NextResponse } from 'next/server';

import { RECOMMENDATION_CONFIG } from '@/config/app.config';
import { getEnv } from '@/config/env';
import { getPool } from '@/database/connection';
import { logRequest } from '@/middleware/logger';
import { createRateLimiter } from '@/middleware/rate-limit';
import { generateRequestId, getClientIp } from '@/middleware/request-id';
import { CuisineRepository } from '@/repositories/cuisine.repository';
import { LocationRepository } from '@/repositories/location.repository';
import { RestaurantRepository } from '@/repositories/restaurant.repository';
import { InMemoryCache } from '@/services/ai/cache';
import { GeminiService } from '@/services/ai/gemini.service';
import { RecommendationService } from '@/services/recommendation/recommendation.service';
import type { RecommendationResponse } from '@/services/recommendation/types';
import { createErrorResponse, createSuccessResponse } from '@/types/api';
import { RecommendationRequestSchema } from '@/validators/recommendation.validator';

// Module-level singletons — persist across requests within the same server instance.
const _cache = new InMemoryCache<RecommendationResponse>(
  RECOMMENDATION_CONFIG.cacheTtlSeconds * 1000,
);
const _rateLimiter = createRateLimiter();

export async function POST(request: NextRequest): Promise<NextResponse> {
  const requestId = generateRequestId();
  const startTime = Date.now();

  const ip = getClientIp(request);
  if (!_rateLimiter.check(ip)) {
    logRequest(requestId, 'POST', '/api/recommendations', 429, Date.now() - startTime);
    const res = NextResponse.json(
      createErrorResponse('RATE_LIMIT_EXCEEDED', 'Too many requests. Try again in 1 minute.'),
      { status: 429 },
    );
    res.headers.set('X-Request-Id', requestId);
    res.headers.set('Retry-After', '60');
    return res;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logRequest(requestId, 'POST', '/api/recommendations', 400, Date.now() - startTime);
    const res = NextResponse.json(
      createErrorResponse('INVALID_JSON', 'Request body must be valid JSON'),
      { status: 400 },
    );
    res.headers.set('X-Request-Id', requestId);
    return res;
  }

  const parsed = RecommendationRequestSchema.safeParse(body);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'root',
      message: issue.message,
    }));
    logRequest(requestId, 'POST', '/api/recommendations', 400, Date.now() - startTime);
    const res = NextResponse.json(
      createErrorResponse('VALIDATION_ERROR', 'Invalid request parameters', details),
      { status: 400 },
    );
    res.headers.set('X-Request-Id', requestId);
    return res;
  }

  const env = getEnv();
  const pool = getPool();

  const geminiService = env.GEMINI_API_KEY
    ? new GeminiService({
        apiKey: env.GEMINI_API_KEY,
        model: env.GEMINI_MODEL,
        timeoutMs: 10_000,
      })
    : undefined;

  const service = new RecommendationService(
    new LocationRepository(pool),
    new CuisineRepository(pool),
    new RestaurantRepository(pool),
    geminiService,
    _cache,
  );

  const result = await service.getRecommendations(parsed.data);

  logRequest(requestId, 'POST', '/api/recommendations', 200, Date.now() - startTime);
  const res = NextResponse.json(createSuccessResponse(result), { status: 200 });
  res.headers.set('X-Request-Id', requestId);
  return res;
}
