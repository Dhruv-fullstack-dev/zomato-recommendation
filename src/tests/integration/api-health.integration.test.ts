/**
 * Integration tests for health endpoints.
 *
 * Tests both /api/health (liveness) and /api/health/ready (readiness) together,
 * verifying that they respond consistently under the same DB conditions.
 */

// ── hoisted mocks ─────────────────────────────────────────────────────────────

const mockCheckDatabaseHealth = vi.hoisted(() => vi.fn());
const mockCheckRedisHealth = vi.hoisted(() =>
  vi.fn().mockResolvedValue({ status: 'not_configured', latencyMs: null }),
);

vi.mock('@/database/health', () => ({
  checkDatabaseHealth: mockCheckDatabaseHealth,
}));

vi.mock('@/database/redis-health', () => ({
  checkRedisHealth: mockCheckRedisHealth,
}));

vi.mock('@/config/env', () => ({
  getEnv: vi.fn().mockReturnValue({
    NODE_ENV: 'test',
    GEMINI_API_KEY: 'test-key-abc',
    GEMINI_MODEL: 'gemini-2.0-flash',
    REDIS_URL: undefined,
  }),
}));

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as getReady } from '@/app/api/health/ready/route';
import { GET as getHealth } from '@/app/api/health/route';

// ── tests ─────────────────────────────────────────────────────────────────────

describe('Health endpoints — DB healthy', () => {
  beforeEach(() => {
    mockCheckDatabaseHealth.mockResolvedValue({ connected: true, latencyMs: 4 });
  });

  it('/api/health always returns 200', async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
  });

  it('/api/health/ready returns 200 when DB is up', async () => {
    const res = await getReady();
    expect(res.status).toBe(200);
  });

  it('/api/health has correct status field', async () => {
    const res = await getHealth();
    const body = await res.json() as { data: { status: string } };
    expect(body.data.status).toBe('healthy');
  });

  it('/api/health/ready has ready:true', async () => {
    const res = await getReady();
    const body = await res.json() as { data: { ready: boolean } };
    expect(body.data.ready).toBe(true);
  });

  it('both endpoints include X-Request-Id header', async () => {
    const [h, r] = await Promise.all([getHealth(), getReady()]);
    expect(h.headers.get('X-Request-Id')).toMatch(/^req_[a-f0-9]{32}$/);
    expect(r.headers.get('X-Request-Id')).toMatch(/^req_[a-f0-9]{32}$/);
  });

  it('request IDs are unique across calls', async () => {
    const [h, r] = await Promise.all([getHealth(), getReady()]);
    expect(h.headers.get('X-Request-Id')).not.toBe(r.headers.get('X-Request-Id'));
  });

  it('/api/health shows gemini:configured when key is set', async () => {
    const res = await getHealth();
    const body = await res.json() as { data: { gemini: string } };
    expect(body.data.gemini).toBe('configured');
  });

  it('/api/health/ready shows gemini configured', async () => {
    const res = await getReady();
    const body = await res.json() as { data: { checks: { gemini: { status: string } } } };
    expect(body.data.checks.gemini.status).toBe('configured');
  });
});

describe('Health endpoints — DB unhealthy', () => {
  beforeEach(() => {
    mockCheckDatabaseHealth.mockResolvedValue({
      connected: false,
      latencyMs: null,
      error: 'ECONNREFUSED',
    });
  });

  it('/api/health still returns 200 (liveness probe always up)', async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
  });

  it('/api/health/ready returns 503 when DB is down', async () => {
    const res = await getReady();
    expect(res.status).toBe(503);
  });

  it('/api/health shows database:disconnected', async () => {
    const res = await getHealth();
    const body = await res.json() as { data: { database: string } };
    expect(body.data.database).toBe('disconnected');
  });

  it('/api/health/ready shows ready:false', async () => {
    const res = await getReady();
    const body = await res.json() as { data: { ready: boolean } };
    expect(body.data.ready).toBe(false);
  });

  it('/api/health/ready exposes error string in database check', async () => {
    const res = await getReady();
    const body = await res.json() as {
      data: { checks: { database: { status: string; error: string } } }
    };
    expect(body.data.checks.database.status).toBe('unhealthy');
    expect(body.data.checks.database.error).toBe('ECONNREFUSED');
  });
});
