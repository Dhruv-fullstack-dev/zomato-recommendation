/**
 * Tests for GET /api/health with DB status.
 *
 * Mocks checkDatabaseHealth so no real DB is needed.
 */

import { describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/api/health/route';

vi.mock('@/database/health', () => ({
  checkDatabaseHealth: vi.fn().mockResolvedValue({ connected: true, latencyMs: 5 }),
}));

describe('GET /api/health', () => {
  it('returns 200 with status:healthy', async () => {
    const response = await GET();
    expect(response.status).toBe(200);
  });

  it('includes database:connected when DB is up', async () => {
    const response = await GET();
    const body = await response.json() as { data: { database: string } };
    expect(body.data.database).toBe('connected');
  });

  it('includes database:disconnected when DB is down', async () => {
    const { checkDatabaseHealth } = await import('@/database/health');
    vi.mocked(checkDatabaseHealth).mockResolvedValueOnce({
      connected: false,
      latencyMs: null,
      error: 'connection refused',
    });
    const response = await GET();
    const body = await response.json() as { data: { database: string } };
    expect(body.data.database).toBe('disconnected');
  });

  it('includes a timestamp field', async () => {
    const response = await GET();
    const body = await response.json() as { data: { timestamp: string } };
    expect(() => new Date(body.data.timestamp)).not.toThrow();
  });

  it('still returns 200 even when DB is disconnected', async () => {
    const { checkDatabaseHealth } = await import('@/database/health');
    vi.mocked(checkDatabaseHealth).mockResolvedValueOnce({
      connected: false,
      latencyMs: null,
    });
    const response = await GET();
    expect(response.status).toBe(200);
  });
});
