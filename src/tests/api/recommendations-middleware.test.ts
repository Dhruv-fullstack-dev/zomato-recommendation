import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ── hoisted mocks ─────────────────────────────────────────────────────────────

const mockCheck = vi.hoisted(() => vi.fn());

vi.mock('@/middleware/rate-limit', () => ({
  RateLimiter: vi.fn(),
  createRateLimiter: vi.fn().mockReturnValue({
    check: mockCheck,
    reset: vi.fn(),
  }),
}));

vi.mock('@/middleware/logger', () => ({
  logRequest: vi.fn(),
}));

vi.mock('@/database/connection', () => ({
  getPool: vi.fn().mockReturnValue({}),
}));

vi.mock('@/services/recommendation/recommendation.service', () => ({
  RecommendationService: vi.fn().mockImplementation(() => ({
    getRecommendations: vi.fn().mockResolvedValue({
      recommendations: [],
      totalMatches: 0,
      generatedAt: '2026-06-06T00:00:00.000Z',
      aiGenerated: false,
    }),
  })),
}));

import { POST } from '@/app/api/recommendations/route';

// ── helpers ───────────────────────────────────────────────────────────────────

function makeRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost:3000/api/recommendations', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

// ── rate limiting tests ───────────────────────────────────────────────────────

describe('POST /api/recommendations — rate limiting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheck.mockReturnValue(false); // simulate rate-limited IP
  });

  it('returns 429 when rate limit is exceeded', async () => {
    const res = await POST(makeRequest({ location: 'Koramangala', minRating: 4.0 }));
    expect(res.status).toBe(429);
  });

  it('returns RATE_LIMIT_EXCEEDED error code', async () => {
    const res = await POST(makeRequest({ location: 'Koramangala', minRating: 4.0 }));
    const body = await res.json() as { error: { code: string } };
    expect(body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });

  it('includes X-Request-Id header on 429 response', async () => {
    const res = await POST(makeRequest({ location: 'Koramangala', minRating: 4.0 }));
    expect(res.headers.get('X-Request-Id')).toMatch(/^req_[a-f0-9]{32}$/);
  });

  it('includes Retry-After header on 429 response', async () => {
    const res = await POST(makeRequest({ location: 'Koramangala', minRating: 4.0 }));
    expect(res.headers.get('Retry-After')).toBe('60');
  });
});

// ── request ID tests ─────────────────────────────────────────────────────────

describe('POST /api/recommendations — request ID', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheck.mockReturnValue(true); // allow requests through
  });

  it('includes X-Request-Id header on successful response', async () => {
    const res = await POST(makeRequest({ location: 'Koramangala', minRating: 4.0 }));
    expect(res.headers.get('X-Request-Id')).toMatch(/^req_[a-f0-9]{32}$/);
  });

  it('includes X-Request-Id header on 400 validation error', async () => {
    const res = await POST(makeRequest({ location: 'Koramangala' })); // missing minRating
    expect(res.status).toBe(400);
    expect(res.headers.get('X-Request-Id')).toMatch(/^req_[a-f0-9]{32}$/);
  });

  it('each request gets a unique X-Request-Id', async () => {
    const r1 = await POST(makeRequest({ location: 'Koramangala', minRating: 4.0 }));
    const r2 = await POST(makeRequest({ location: 'Indiranagar', minRating: 3.5 }));
    const id1 = r1.headers.get('X-Request-Id');
    const id2 = r2.headers.get('X-Request-Id');
    expect(id1).not.toBe(id2);
  });
});
