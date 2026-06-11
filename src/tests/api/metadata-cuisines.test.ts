import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/database/connection', () => ({
  getPool: vi.fn().mockReturnValue({}),
}));

const mockFindAll = vi.fn();

vi.mock('@/repositories/cuisine.repository', () => ({
  CuisineRepository: vi.fn().mockImplementation(() => ({
    findAll: mockFindAll,
  })),
}));

vi.mock('@/middleware/rate-limit', () => ({
  RateLimiter: vi.fn(),
  createRateLimiter: vi.fn().mockReturnValue({
    check: vi.fn().mockReturnValue(true),
    reset: vi.fn(),
  }),
}));

vi.mock('@/middleware/logger', () => ({
  logRequest: vi.fn(),
}));

// Always-miss cache so tests don't share state across runs
vi.mock('@/services/ai/cache', () => ({
  InMemoryCache: vi.fn().mockImplementation(() => ({
    get: vi.fn().mockReturnValue(null),
    set: vi.fn(),
  })),
}));

import { GET } from '@/app/api/metadata/cuisines/route';

const SAMPLE_CUISINES = [
  { id: 'c-1', display_name: 'North Indian', name_normalized: 'north indian', created_at: new Date() },
  { id: 'c-2', display_name: 'South Indian', name_normalized: 'south indian', created_at: new Date() },
  { id: 'c-3', display_name: 'Chinese', name_normalized: 'chinese', created_at: new Date() },
];

function makeRequest(params: Record<string, string> = {}): NextRequest {
  const url = new URL('http://localhost:3000/api/metadata/cuisines');
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  return new NextRequest(url.toString());
}

describe('GET /api/metadata/cuisines', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFindAll.mockResolvedValue(SAMPLE_CUISINES);
  });

  it('returns 200 with cuisine list', async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
  });

  it('returns items with id and name fields', async () => {
    const res = await GET(makeRequest());
    const body = await res.json() as { data: { items: Array<{ id: string; name: string }> } };
    const first = body.data.items[0]!;
    expect(first).toHaveProperty('id');
    expect(first).toHaveProperty('name');
    expect(first).not.toHaveProperty('city');
  });

  it('returns pagination meta', async () => {
    const res = await GET(makeRequest());
    const body = await res.json() as { data: { pagination: { totalItems: number } } };
    expect(body.data.pagination.totalItems).toBe(3);
  });

  it('filters by search param (case insensitive)', async () => {
    const res = await GET(makeRequest({ search: 'indian' }));
    const body = await res.json() as { data: { items: Array<{ name: string }>; pagination: { totalItems: number } } };
    expect(body.data.pagination.totalItems).toBe(2);
    expect(body.data.items.every((i) => i.name.toLowerCase().includes('indian'))).toBe(true);
  });

  it('returns empty list when search matches nothing', async () => {
    const res = await GET(makeRequest({ search: 'zzznomatch' }));
    const body = await res.json() as { data: { items: unknown[]; pagination: { totalItems: number } } };
    expect(body.data.items).toHaveLength(0);
    expect(body.data.pagination.totalItems).toBe(0);
  });

  it('returns 400 for invalid pageSize', async () => {
    const res = await GET(makeRequest({ pageSize: '200' }));
    expect(res.status).toBe(400);
  });

  it('returns X-Request-Id header', async () => {
    const res = await GET(makeRequest());
    expect(res.headers.get('X-Request-Id')).toMatch(/^req_[a-f0-9]{32}$/);
  });
});
