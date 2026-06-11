/**
 * E2E test: User Request → POST /api/recommendations → DB → Pipeline → Response.
 *
 * Mocks at the infrastructure edge only (repositories, DB connection, rate limiter,
 * logger). The real RecommendationService and all 5 stages run as-is.
 * Gemini is NOT configured (no GEMINI_API_KEY) so the deterministic path runs.
 */

// ── hoisted mocks ─────────────────────────────────────────────────────────────

const mockLocationFindByName = vi.hoisted(() => vi.fn());
const mockRestaurantFilter = vi.hoisted(() => vi.fn());
const mockCuisineFindByRestaurantIds = vi.hoisted(() => vi.fn());
const mockRateLimiterCheck = vi.hoisted(() => vi.fn().mockReturnValue(true));

vi.mock('@/database/connection', () => ({
  getPool: vi.fn().mockReturnValue({}),
}));

vi.mock('@/repositories/location.repository', () => ({
  LocationRepository: vi.fn().mockImplementation(() => ({
    findByName: mockLocationFindByName,
    findAll: vi.fn().mockResolvedValue([]),
    search: vi.fn().mockResolvedValue([]),
    findById: vi.fn().mockResolvedValue(null),
    findOrCreate: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue(null),
  })),
}));

vi.mock('@/repositories/restaurant.repository', () => ({
  RestaurantRepository: vi.fn().mockImplementation(() => ({
    filter: mockRestaurantFilter,
    findById: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue(null),
    search: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(0),
  })),
}));

vi.mock('@/repositories/cuisine.repository', () => ({
  CuisineRepository: vi.fn().mockImplementation(() => ({
    findByRestaurantIds: mockCuisineFindByRestaurantIds,
    findByRestaurantId: vi.fn().mockResolvedValue([]),
    findAll: vi.fn().mockResolvedValue([]),
    findByName: vi.fn().mockResolvedValue(null),
    findOrCreate: vi.fn(),
    findById: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    attachToRestaurant: vi.fn(),
    attachManyToRestaurant: vi.fn(),
  })),
}));

vi.mock('@/middleware/rate-limit', () => ({
  createRateLimiter: vi.fn().mockReturnValue({
    check: mockRateLimiterCheck,
    reset: vi.fn(),
  }),
}));

vi.mock('@/middleware/logger', () => ({
  logRequest: vi.fn(),
}));

vi.mock('@/services/ai/cache', () => ({
  InMemoryCache: vi.fn().mockImplementation(() => ({
    get: vi.fn().mockReturnValue(null),
    set: vi.fn(),
    delete: vi.fn(),
    clear: vi.fn(),
    size: 0,
  })),
}));

vi.mock('@/config/env', () => ({
  getEnv: vi.fn().mockReturnValue({
    NODE_ENV: 'test',
    GEMINI_API_KEY: undefined,
    GEMINI_MODEL: 'gemini-2.0-flash',
    DATABASE_URL: 'postgres://localhost/test',
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  }),
}));

// ── imports (after mocks) ─────────────────────────────────────────────────────

import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/recommendations/route';

import { LOCATION_KORAMANGALA } from '../fixtures/locations.fixture';
import { CUISINE_MAP, RESTAURANT_FIXTURES } from '../fixtures/restaurants.fixture';

// ── helpers ───────────────────────────────────────────────────────────────────

function makeRequest(body: unknown, ip = '192.168.1.1'): NextRequest {
  return new NextRequest('http://localhost:3000/api/recommendations', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': ip,
    },
  });
}

const validBody = { location: 'Koramangala', minRating: 4.0 };

// ── tests ─────────────────────────────────────────────────────────────────────

describe('E2E: POST /api/recommendations — full pipeline', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRateLimiterCheck.mockReturnValue(true);
    mockLocationFindByName.mockResolvedValue(LOCATION_KORAMANGALA);
    mockRestaurantFilter.mockResolvedValue(RESTAURANT_FIXTURES);
    mockCuisineFindByRestaurantIds.mockResolvedValue(CUISINE_MAP);
  });

  it('returns HTTP 200 for a valid request', async () => {
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(200);
  });

  it('response body has correct shape', async () => {
    const res = await POST(makeRequest(validBody));
    const body = await res.json() as {
      data: {
        recommendations: unknown[];
        totalMatches: number;
        aiGenerated: boolean;
        generatedAt: string;
      }
    };
    expect(body.data).toHaveProperty('recommendations');
    expect(body.data).toHaveProperty('totalMatches');
    expect(body.data).toHaveProperty('aiGenerated');
    expect(body.data).toHaveProperty('generatedAt');
    expect(body.data.aiGenerated).toBe(false);
  });

  it('returns real recommendations (real pipeline, not mocked service)', async () => {
    const res = await POST(makeRequest(validBody));
    const body = await res.json() as { data: { recommendations: Array<{ restaurant: { name: string }; rank: number }> } };
    expect(body.data.recommendations.length).toBeGreaterThan(0);
    // Verify the real pipeline ranked by rating (highest first)
    const recs = body.data.recommendations;
    expect(recs[0]?.restaurant.name).toBe('Spice Garden');  // rating 4.5
    expect(recs[0]?.rank).toBe(1);
  });

  it('includes X-Request-Id header', async () => {
    const res = await POST(makeRequest(validBody));
    expect(res.headers.get('X-Request-Id')).toMatch(/^req_[a-f0-9]{32}$/);
  });

  it('each call gets a unique request ID', async () => {
    const [r1, r2] = await Promise.all([
      POST(makeRequest(validBody, '10.0.0.1')),
      POST(makeRequest(validBody, '10.0.0.2')),
    ]);
    expect(r1.headers.get('X-Request-Id')).not.toBe(r2.headers.get('X-Request-Id'));
  });

  it('returns 400 for missing required fields', async () => {
    const res = await POST(makeRequest({ location: 'Koramangala' })); // missing minRating
    expect(res.status).toBe(400);
  });

  it('returns 400 for invalid minRating type', async () => {
    const res = await POST(makeRequest({ location: 'Koramangala', minRating: 'bad' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 for malformed JSON', async () => {
    const req = new NextRequest('http://localhost:3000/api/recommendations', {
      method: 'POST',
      body: 'not-json',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '1.2.3.4' },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 429 when rate limit is exceeded', async () => {
    mockRateLimiterCheck.mockReturnValue(false);
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('60');
  });

  it('returns empty list when no restaurants match', async () => {
    mockRestaurantFilter.mockResolvedValue([]);
    const res = await POST(makeRequest(validBody));
    const body = await res.json() as { data: { recommendations: unknown[]; message?: string } };
    expect(body.data.recommendations).toHaveLength(0);
    expect(body.data.message).toBe('No matching restaurants found');
  });

  it('totalMatches reflects the number of restaurants the DB returned', async () => {
    const res = await POST(makeRequest(validBody));
    const body = await res.json() as { data: { totalMatches: number } };
    expect(body.data.totalMatches).toBe(RESTAURANT_FIXTURES.length);
  });

  it('respects the limit parameter end-to-end', async () => {
    const res = await POST(makeRequest({ ...validBody, limit: 1 }));
    const body = await res.json() as { data: { recommendations: unknown[] } };
    expect(body.data.recommendations.length).toBeLessThanOrEqual(1);
  });
});
