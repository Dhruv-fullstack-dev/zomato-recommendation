/**
 * Tests for the database health check module.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetPoolForTest } from '@/database/connection';
import { checkDatabaseHealth } from '@/database/health';

const mockQuery = vi.fn();

vi.mock('@/database/connection', () => ({
  getPool: vi.fn(() => ({ query: mockQuery })),
  resetPoolForTest: vi.fn(),
}));

describe('database/health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetPoolForTest();
  });

  it('returns connected:true and a non-negative latencyMs on success', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ '?column?': 1 }] });
    const result = await checkDatabaseHealth();
    expect(result.connected).toBe(true);
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    expect(result.error).toBeUndefined();
  });

  it('calls SELECT 1', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });
    await checkDatabaseHealth();
    expect(mockQuery).toHaveBeenCalledWith('SELECT 1');
  });

  it('returns connected:false when pool.query throws', async () => {
    mockQuery.mockRejectedValueOnce(new Error('connection refused'));
    const result = await checkDatabaseHealth();
    expect(result.connected).toBe(false);
    expect(result.latencyMs).toBeNull();
    expect(result.error).toBe('connection refused');
  });

  it('returns connected:false when getPool throws (no DATABASE_URL)', async () => {
    const { getPool } = await import('@/database/connection');
    vi.mocked(getPool).mockImplementationOnce(() => {
      throw new Error('DATABASE_URL is not configured');
    });
    const result = await checkDatabaseHealth();
    expect(result.connected).toBe(false);
    expect(result.error).toMatch(/DATABASE_URL/);
  });

  it('never throws — swallows all errors', async () => {
    mockQuery.mockRejectedValueOnce(new Error('timeout'));
    await expect(checkDatabaseHealth()).resolves.toBeDefined();
  });
});
