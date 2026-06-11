import { beforeEach, describe, expect, it } from 'vitest';

import { MetricsCollector } from '@/monitoring/metrics';

describe('MetricsCollector — API metrics', () => {
  let m: MetricsCollector;

  beforeEach(() => {
    m = new MetricsCollector();
  });

  it('records a successful request', () => {
    m.recordApiRequest('/api/recommendations', 200, 120);
    const snap = m.snapshot();
    expect(snap.api['/api/recommendations']?.requestCount).toBe(1);
    expect(snap.api['/api/recommendations']?.errorCount).toBe(0);
  });

  it('counts 5xx responses as errors', () => {
    m.recordApiRequest('/api/recommendations', 500, 10);
    expect(m.snapshot().api['/api/recommendations']?.errorCount).toBe(1);
  });

  it('does not count 4xx as server errors', () => {
    m.recordApiRequest('/api/recommendations', 400, 10);
    expect(m.snapshot().api['/api/recommendations']?.errorCount).toBe(0);
  });

  it('aggregates status codes', () => {
    m.recordApiRequest('/api/health', 200, 5);
    m.recordApiRequest('/api/health', 200, 6);
    m.recordApiRequest('/api/health', 503, 3);
    const snap = m.snapshot().api['/api/health'];
    expect(snap?.statusCounts[200]).toBe(2);
    expect(snap?.statusCounts[503]).toBe(1);
  });

  it('tracks latency percentiles', () => {
    for (let i = 0; i < 100; i++) {
      m.recordApiRequest('/api/test', 200, i * 10);
    }
    const snap = m.snapshot().api['/api/test'];
    expect(snap?.latency.p50).toBeGreaterThan(0);
    expect(snap?.latency.p95).toBeGreaterThanOrEqual(snap?.latency.p50 ?? 0);
  });

  it('tracks separate namespaces per path', () => {
    m.recordApiRequest('/api/a', 200, 10);
    m.recordApiRequest('/api/b', 200, 20);
    const snap = m.snapshot();
    expect(snap.api['/api/a']?.requestCount).toBe(1);
    expect(snap.api['/api/b']?.requestCount).toBe(1);
  });
});

describe('MetricsCollector — Gemini metrics', () => {
  let m: MetricsCollector;

  beforeEach(() => {
    m = new MetricsCollector();
  });

  it('counts successful Gemini calls', () => {
    m.recordGeminiCall(true, 500);
    expect(m.snapshot().gemini.callCount).toBe(1);
    expect(m.snapshot().gemini.errorCount).toBe(0);
  });

  it('counts failed Gemini calls', () => {
    m.recordGeminiCall(false, 1500, 'TIMEOUT');
    const snap = m.snapshot().gemini;
    expect(snap.errorCount).toBe(1);
    expect(snap.timeoutCount).toBe(1);
    expect(snap.rateLimitCount).toBe(0);
  });

  it('counts rate limit errors separately', () => {
    m.recordGeminiCall(false, 100, 'RATE_LIMIT');
    expect(m.snapshot().gemini.rateLimitCount).toBe(1);
  });

  it('tracks circuit breaker state', () => {
    m.setCircuitBreakerState(true);
    expect(m.snapshot().gemini.circuitBreakerOpen).toBe(true);
    m.setCircuitBreakerState(false);
    expect(m.snapshot().gemini.circuitBreakerOpen).toBe(false);
  });
});

describe('MetricsCollector — cache metrics', () => {
  let m: MetricsCollector;

  beforeEach(() => {
    m = new MetricsCollector();
  });

  it('records cache hits and misses', () => {
    m.recordCacheHit('recommendations');
    m.recordCacheHit('recommendations');
    m.recordCacheMiss('recommendations');
    const snap = m.snapshot().cache['recommendations'];
    expect(snap?.hits).toBe(2);
    expect(snap?.misses).toBe(1);
  });

  it('calculates hit rate', () => {
    m.recordCacheHit('ns');
    m.recordCacheHit('ns');
    m.recordCacheMiss('ns');
    const snap = m.snapshot().cache['ns'];
    expect(snap?.hitRate).toBeCloseTo(2 / 3, 5);
  });

  it('hit rate is 0 with no calls', () => {
    m.recordCacheMiss('empty');
    expect(m.snapshot().cache['empty']?.hitRate).toBe(0);
  });

  it('records sets and deletes', () => {
    m.recordCacheSet('r');
    m.recordCacheDelete('r');
    const snap = m.snapshot().cache['r'];
    expect(snap?.sets).toBe(1);
    expect(snap?.deletes).toBe(1);
  });
});

describe('MetricsCollector — database metrics', () => {
  let m: MetricsCollector;

  beforeEach(() => {
    m = new MetricsCollector();
  });

  it('counts queries', () => {
    m.recordDatabaseQuery(true, 10);
    m.recordDatabaseQuery(true, 20);
    expect(m.snapshot().database.queryCount).toBe(2);
  });

  it('counts query errors', () => {
    m.recordDatabaseQuery(false, 5);
    expect(m.snapshot().database.errorCount).toBe(1);
  });

  it('tracks latency', () => {
    m.recordDatabaseQuery(true, 15);
    expect(m.snapshot().database.latency.count).toBe(1);
    expect(m.snapshot().database.latency.totalMs).toBe(15);
  });
});

describe('MetricsCollector — snapshot and reset', () => {
  it('snapshot excludes raw samples (privacy / size)', () => {
    const m = new MetricsCollector();
    m.recordApiRequest('/api/test', 200, 100);
    const snap = m.snapshot();
    expect(snap.api['/api/test']?.latency.samples).toHaveLength(0);
  });

  it('snapshot includes capturedAt and uptime', () => {
    const m = new MetricsCollector();
    const snap = m.snapshot();
    expect(snap.capturedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(snap.uptime).toBeGreaterThanOrEqual(0);
  });

  it('reset() clears all metrics', () => {
    const m = new MetricsCollector();
    m.recordApiRequest('/api/test', 200, 100);
    m.recordGeminiCall(true, 500);
    m.recordCacheHit('ns');
    m.recordDatabaseQuery(true, 10);
    m.reset();
    const snap = m.snapshot();
    expect(Object.keys(snap.api)).toHaveLength(0);
    expect(snap.gemini.callCount).toBe(0);
    expect(Object.keys(snap.cache)).toHaveLength(0);
    expect(snap.database.queryCount).toBe(0);
  });
});
