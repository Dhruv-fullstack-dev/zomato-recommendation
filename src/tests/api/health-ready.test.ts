import { beforeEach, describe, expect, it, vi } from 'vitest';

// ── hoisted mocks ─────────────────────────────────────────────────────────────

const mockCheckDatabaseHealth = vi.hoisted(() => vi.fn());
const mockCheckRedisHealth = vi.hoisted(() => vi.fn());

vi.mock('@/database/health', () => ({
  checkDatabaseHealth: mockCheckDatabaseHealth,
}));

vi.mock('@/database/redis-health', () => ({
  checkRedisHealth: mockCheckRedisHealth,
}));

vi.mock('@/config/env', () => ({
  getEnv: vi.fn().mockReturnValue({
    NODE_ENV: 'test',
    GEMINI_API_KEY: undefined,
    GEMINI_MODEL: 'gemini-2.0-flash',
    REDIS_URL: undefined,
  }),
}));

import { GET } from '@/app/api/health/ready/route';

// ── tests ─────────────────────────────────────────────────────────────────────

describe('GET /api/health/ready', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRedisHealth.mockResolvedValue({ status: 'not_configured', latencyMs: null });
  });

  it('returns 200 when the database is healthy', async () => {
    mockCheckDatabaseHealth.mockResolvedValue({ connected: true, latencyMs: 5 });
    const res = await GET();
    expect(res.status).toBe(200);
  });

  it('returns ready:true when DB is healthy', async () => {
    mockCheckDatabaseHealth.mockResolvedValue({ connected: true, latencyMs: 5 });
    const res = await GET();
    const body = await res.json() as { data: { ready: boolean } };
    expect(body.data.ready).toBe(true);
  });

  it('returns 503 when the database is unhealthy', async () => {
    mockCheckDatabaseHealth.mockResolvedValue({ connected: false, latencyMs: null, error: 'Connection refused' });
    const res = await GET();
    expect(res.status).toBe(503);
  });

  it('returns ready:false when DB is unhealthy', async () => {
    mockCheckDatabaseHealth.mockResolvedValue({ connected: false, latencyMs: null, error: 'Connection refused' });
    const res = await GET();
    const body = await res.json() as { data: { ready: boolean } };
    expect(body.data.ready).toBe(false);
  });

  it('returns database health details in checks', async () => {
    mockCheckDatabaseHealth.mockResolvedValue({ connected: true, latencyMs: 8 });
    const res = await GET();
    const body = await res.json() as { data: { checks: { database: { status: string; latencyMs: number } } } };
    expect(body.data.checks.database.status).toBe('healthy');
    expect(body.data.checks.database.latencyMs).toBe(8);
  });

  it('returns gemini not_configured when GEMINI_API_KEY is absent', async () => {
    mockCheckDatabaseHealth.mockResolvedValue({ connected: true, latencyMs: 5 });
    const res = await GET();
    const body = await res.json() as { data: { checks: { gemini: { status: string } } } };
    expect(body.data.checks.gemini.status).toBe('not_configured');
  });

  it('returns redis check in checks', async () => {
    mockCheckDatabaseHealth.mockResolvedValue({ connected: true, latencyMs: 5 });
    mockCheckRedisHealth.mockResolvedValue({ status: 'healthy', latencyMs: 2 });
    const res = await GET();
    const body = await res.json() as { data: { checks: { redis: { status: string; latencyMs: number } } } };
    expect(body.data.checks.redis.status).toBe('healthy');
    expect(body.data.checks.redis.latencyMs).toBe(2);
  });

  it('redis not_configured does not affect readiness', async () => {
    mockCheckDatabaseHealth.mockResolvedValue({ connected: true, latencyMs: 5 });
    mockCheckRedisHealth.mockResolvedValue({ status: 'not_configured', latencyMs: null });
    const res = await GET();
    expect(res.status).toBe(200);
  });

  it('redis unhealthy does not affect readiness (DB is the gate)', async () => {
    mockCheckDatabaseHealth.mockResolvedValue({ connected: true, latencyMs: 5 });
    mockCheckRedisHealth.mockResolvedValue({ status: 'unhealthy', latencyMs: null, error: 'ECONNREFUSED' });
    const res = await GET();
    expect(res.status).toBe(200);
  });

  it('returns X-Request-Id header', async () => {
    mockCheckDatabaseHealth.mockResolvedValue({ connected: true, latencyMs: 5 });
    const res = await GET();
    expect(res.headers.get('X-Request-Id')).toMatch(/^req_[a-f0-9]{32}$/);
  });
});
