import { afterEach, describe, expect, it, vi } from 'vitest';

import { checkRedisHealth } from '@/database/redis-health';

describe('checkRedisHealth()', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns not_configured when REDIS_URL is undefined', async () => {
    const result = await checkRedisHealth(undefined);
    expect(result.status).toBe('not_configured');
    expect(result.latencyMs).toBeNull();
  });

  it('returns not_configured when REDIS_URL is empty string', async () => {
    const result = await checkRedisHealth('');
    expect(result.status).toBe('not_configured');
  });

  it('returns not_configured for non-Upstash Redis URL', async () => {
    const result = await checkRedisHealth('redis://localhost:6379');
    expect(result.status).toBe('not_configured');
    expect(result.error).toBeUndefined();
  });

  it('returns healthy for a successful Upstash ping', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    const result = await checkRedisHealth('redis://default:token@my-db.upstash.io:6379');
    expect(result.status).toBe('healthy');
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('returns unhealthy when Upstash responds with non-OK', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    const result = await checkRedisHealth('redis://default:token@my-db.upstash.io:6379');
    expect(result.status).toBe('unhealthy');
    expect(result.error).toContain('503');
  });

  it('returns unhealthy on network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));
    const result = await checkRedisHealth('redis://default:token@my-db.upstash.io:6379');
    expect(result.status).toBe('unhealthy');
    expect(result.error).toContain('ECONNREFUSED');
  });

  it('includes latencyMs on unhealthy response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
    const result = await checkRedisHealth('redis://default:token@my-db.upstash.io:6379');
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('never throws — always returns a result object', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network error')));
    const result = await checkRedisHealth('redis://default:token@my-db.upstash.io:6379');
    expect(result).toHaveProperty('status');
  });
});
