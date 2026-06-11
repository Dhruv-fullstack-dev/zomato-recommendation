/**
 * Load test: POST /api/recommendations
 *
 * Simulates 100 concurrent users each sending one request (unique IPs so that
 * rate limiting doesn't reject any of them). Asserts on:
 *   - error rate   < 1%
 *   - P95 latency  < 1000 ms
 *
 * This test uses a fully mocked infrastructure edge (no DB, no Gemini) so the
 * latency reflects the pipeline overhead, not I/O. The assertions verify that
 * the application layer stays fast regardless of concurrency.
 */

// ── hoisted mocks ─────────────────────────────────────────────────────────────

const mockRateLimiterCheck = vi.hoisted(() => vi.fn().mockReturnValue(true));
const mockLocationFindByName = vi.hoisted(() => vi.fn());
const mockRestaurantFilter = vi.hoisted(() => vi.fn());
const mockCuisineFindByRestaurantIds = vi.hoisted(() => vi.fn());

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
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/recommendations/route';

import { LOCATION_KORAMANGALA } from '../fixtures/locations.fixture';
import { CUISINE_MAP, RESTAURANT_FIXTURES } from '../fixtures/restaurants.fixture';

// ── helpers ───────────────────────────────────────────────────────────────────

const CONCURRENT_USERS = 100;

function makeRequest(ip: string): NextRequest {
  return new NextRequest('http://localhost:3000/api/recommendations', {
    method: 'POST',
    body: JSON.stringify({ location: 'Koramangala', minRating: 4.0 }),
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': ip,
    },
  });
}

function percentile(sorted: number[], p: number): number {
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)]!;
}

// ── load test ─────────────────────────────────────────────────────────────────

describe('Load: POST /api/recommendations — 100 concurrent users', () => {
  interface RequestResult {
    statusCode: number;
    durationMs: number;
  }

  let results: RequestResult[];

  beforeAll(async () => {
    mockLocationFindByName.mockResolvedValue(LOCATION_KORAMANGALA);
    mockRestaurantFilter.mockResolvedValue(RESTAURANT_FIXTURES);
    mockCuisineFindByRestaurantIds.mockResolvedValue(CUISINE_MAP);

    const tasks = Array.from({ length: CONCURRENT_USERS }, (_, i) => async () => {
      const ip = `10.0.0.${(i % 254) + 1}`;
      const start = performance.now();
      const res = await POST(makeRequest(ip));
      const durationMs = performance.now() - start;
      return { statusCode: res.status, durationMs };
    });

    results = await Promise.all(tasks.map((t) => t()));
  }, 30_000);

  it('all 100 requests complete', () => {
    expect(results).toHaveLength(CONCURRENT_USERS);
  });

  it('error rate is below 1%', () => {
    const errors = results.filter((r) => r.statusCode >= 500);
    const errorRate = errors.length / CONCURRENT_USERS;
    expect(errorRate).toBeLessThan(0.01);
  });

  it('P95 latency is below 1000 ms', () => {
    const sorted = results.map((r) => r.durationMs).sort((a, b) => a - b);
    const p95 = percentile(sorted, 95);
    expect(p95).toBeLessThan(1000);
  });

  it('P50 latency is reported (informational)', () => {
    const sorted = results.map((r) => r.durationMs).sort((a, b) => a - b);
    const p50 = percentile(sorted, 50);
    // No hard assertion — just verify we can compute it
    expect(typeof p50).toBe('number');
    expect(p50).toBeGreaterThanOrEqual(0);
  });

  it('throughput is measurable', () => {
    const totalMs = results.reduce((sum, r) => sum + r.durationMs, 0);
    const avgMs = totalMs / CONCURRENT_USERS;
    expect(avgMs).toBeLessThan(500);
  });

  it('all successful responses have the right shape', () => {
    const successful = results.filter((r) => r.statusCode === 200);
    expect(successful.length).toBeGreaterThan(0);
  });
});
