import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/database/connection', () => ({
  getPool: vi.fn().mockReturnValue({}),
}));

const mockFindAll = vi.fn();
const mockSearch = vi.fn();

vi.mock('@/repositories/location.repository', () => ({
  LocationRepository: vi.fn().mockImplementation(() => ({
    findAll: mockFindAll,
    search: mockSearch,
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

import { GET } from '@/app/api/metadata/locations/route';

const SAMPLE_LOCATIONS = [
  { id: 'loc-1', display_name: 'Koramangala', name_normalized: 'koramangala', city: 'Bangalore', created_at: new Date() },
  { id: 'loc-2', display_name: 'Indiranagar', name_normalized: 'indiranagar', city: 'Bangalore', created_at: new Date() },
  { id: 'loc-3', display_name: 'Whitefield', name_normalized: 'whitefield', city: 'Bangalore', created_at: new Date() },
];

function makeRequest(params: Record<string, string> = {}): NextRequest {
  const url = new URL('http://localhost:3000/api/metadata/locations');
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  return new NextRequest(url.toString());
}

describe('GET /api/metadata/locations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFindAll.mockResolvedValue(SAMPLE_LOCATIONS);
    mockSearch.mockResolvedValue([SAMPLE_LOCATIONS[0]!]);
  });

  it('returns 200 with location list', async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
  });

  it('returns success:true', async () => {
    const res = await GET(makeRequest());
    const body = await res.json() as { success: boolean };
    expect(body.success).toBe(true);
  });

  it('returns items with id, name, city fields', async () => {
    const res = await GET(makeRequest());
    const body = await res.json() as { data: { items: Array<{ id: string; name: string; city: string }> } };
    const first = body.data.items[0]!;
    expect(first).toHaveProperty('id');
    expect(first).toHaveProperty('name');
    expect(first).toHaveProperty('city');
  });

  it('returns pagination meta with totalItems', async () => {
    const res = await GET(makeRequest());
    const body = await res.json() as { data: { pagination: { totalItems: number; page: number; pageSize: number } } };
    expect(body.data.pagination.totalItems).toBe(3);
    expect(body.data.pagination.page).toBe(1);
    expect(body.data.pagination.pageSize).toBe(20);
  });

  it('respects page and pageSize query params', async () => {
    const res = await GET(makeRequest({ page: '1', pageSize: '2' }));
    const body = await res.json() as { data: { items: unknown[]; pagination: { pageSize: number; totalItems: number } } };
    expect(body.data.items).toHaveLength(2);
    expect(body.data.pagination.pageSize).toBe(2);
    expect(body.data.pagination.totalItems).toBe(3);
  });

  it('calls repo.search() when search param is provided', async () => {
    await GET(makeRequest({ search: 'koram' }));
    expect(mockSearch).toHaveBeenCalledWith('koram', 100);
    expect(mockFindAll).not.toHaveBeenCalled();
  });

  it('returns 400 for page=0', async () => {
    const res = await GET(makeRequest({ page: '0' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 for pageSize=101', async () => {
    const res = await GET(makeRequest({ pageSize: '101' }));
    expect(res.status).toBe(400);
    const body = await res.json() as { error: { code: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns X-Request-Id header', async () => {
    const res = await GET(makeRequest());
    expect(res.headers.get('X-Request-Id')).toMatch(/^req_[a-f0-9]{32}$/);
  });

  it('returns empty items array when no locations exist', async () => {
    mockFindAll.mockResolvedValue([]);
    const res = await GET(makeRequest());
    const body = await res.json() as { data: { items: unknown[]; pagination: { totalItems: number } } };
    expect(body.data.items).toHaveLength(0);
    expect(body.data.pagination.totalItems).toBe(0);
  });
});
