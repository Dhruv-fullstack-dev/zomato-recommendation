/**
 * In-process metrics collector.
 *
 * Records counters and latency histograms for the key production signals:
 *   - API request latency + error rates
 *   - Gemini ranking latency + error rates
 *   - Cache hit / miss rates
 *   - Database query latency
 *
 * No external dependency — uses plain in-memory maps with rolling 60-second
 * windows. In a real multi-instance deployment these would be exported to
 * Prometheus / Datadog via the /api/metrics endpoint.
 *
 * Usage:
 *   metrics.recordApiRequest('/api/recommendations', 200, 142);
 *   metrics.recordGeminiCall(true, 890);
 *   metrics.recordCacheHit('recommendations');
 */

// ── Types ──────────────────────────────────────────────────────────────────

export interface LatencyBucket {
  count: number;
  totalMs: number;
  p50: number;
  p95: number;
  samples: number[];
}

export interface ApiMetrics {
  requestCount: number;
  errorCount: number;
  latency: LatencyBucket;
  statusCounts: Record<number, number>;
}

export interface GeminiMetrics {
  callCount: number;
  errorCount: number;
  timeoutCount: number;
  rateLimitCount: number;
  latency: LatencyBucket;
  circuitBreakerOpen: boolean;
}

export interface CacheMetrics {
  hits: number;
  misses: number;
  hitRate: number;
  sets: number;
  deletes: number;
}

export interface DatabaseMetrics {
  queryCount: number;
  errorCount: number;
  latency: LatencyBucket;
}

export interface MetricsSnapshot {
  capturedAt: string;
  uptime: number;
  api: Record<string, ApiMetrics>;
  gemini: GeminiMetrics;
  cache: Record<string, CacheMetrics>;
  database: DatabaseMetrics;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function makeLatencyBucket(): LatencyBucket {
  return { count: 0, totalMs: 0, p50: 0, p95: 0, samples: [] };
}

function updateLatency(bucket: LatencyBucket, durationMs: number): void {
  bucket.count++;
  bucket.totalMs += durationMs;
  bucket.samples.push(durationMs);

  if (bucket.samples.length > 1000) {
    bucket.samples.shift();
  }

  const sorted = [...bucket.samples].sort((a, b) => a - b);
  const p50Idx = Math.floor(sorted.length * 0.5);
  const p95Idx = Math.floor(sorted.length * 0.95);
  bucket.p50 = sorted[p50Idx] ?? 0;
  bucket.p95 = sorted[p95Idx] ?? 0;
}

function makeCacheMetrics(): CacheMetrics {
  return { hits: 0, misses: 0, hitRate: 0, sets: 0, deletes: 0 };
}

function updateCacheHitRate(m: CacheMetrics): void {
  const total = m.hits + m.misses;
  m.hitRate = total === 0 ? 0 : m.hits / total;
}

// ── MetricsCollector ───────────────────────────────────────────────────────

export class MetricsCollector {
  private readonly startTime = Date.now();

  private readonly apiMetrics = new Map<string, ApiMetrics>();

  private readonly geminiMetrics: GeminiMetrics = {
    callCount: 0,
    errorCount: 0,
    timeoutCount: 0,
    rateLimitCount: 0,
    latency: makeLatencyBucket(),
    circuitBreakerOpen: false,
  };

  private readonly cacheMetrics = new Map<string, CacheMetrics>();

  private readonly dbMetrics: DatabaseMetrics = {
    queryCount: 0,
    errorCount: 0,
    latency: makeLatencyBucket(),
  };

  // ── API ──────────────────────────────────────────────────────────────────

  recordApiRequest(path: string, statusCode: number, durationMs: number): void {
    let m = this.apiMetrics.get(path);
    if (!m) {
      m = { requestCount: 0, errorCount: 0, latency: makeLatencyBucket(), statusCounts: {} };
      this.apiMetrics.set(path, m);
    }

    m.requestCount++;
    m.statusCounts[statusCode] = (m.statusCounts[statusCode] ?? 0) + 1;

    if (statusCode >= 500) m.errorCount++;

    updateLatency(m.latency, durationMs);
  }

  // ── Gemini ───────────────────────────────────────────────────────────────

  recordGeminiCall(success: boolean, durationMs: number, errorType?: 'TIMEOUT' | 'RATE_LIMIT' | 'API_ERROR'): void {
    this.geminiMetrics.callCount++;
    updateLatency(this.geminiMetrics.latency, durationMs);

    if (!success) {
      this.geminiMetrics.errorCount++;
      if (errorType === 'TIMEOUT') this.geminiMetrics.timeoutCount++;
      if (errorType === 'RATE_LIMIT') this.geminiMetrics.rateLimitCount++;
    }
  }

  setCircuitBreakerState(open: boolean): void {
    this.geminiMetrics.circuitBreakerOpen = open;
  }

  // ── Cache ─────────────────────────────────────────────────────────────────

  recordCacheHit(namespace: string): void {
    const m = this.getOrCreateCacheMetrics(namespace);
    m.hits++;
    updateCacheHitRate(m);
  }

  recordCacheMiss(namespace: string): void {
    const m = this.getOrCreateCacheMetrics(namespace);
    m.misses++;
    updateCacheHitRate(m);
  }

  recordCacheSet(namespace: string): void {
    const m = this.getOrCreateCacheMetrics(namespace);
    m.sets++;
  }

  recordCacheDelete(namespace: string): void {
    const m = this.getOrCreateCacheMetrics(namespace);
    m.deletes++;
  }

  private getOrCreateCacheMetrics(namespace: string): CacheMetrics {
    let m = this.cacheMetrics.get(namespace);
    if (!m) {
      m = makeCacheMetrics();
      this.cacheMetrics.set(namespace, m);
    }
    return m;
  }

  // ── Database ──────────────────────────────────────────────────────────────

  recordDatabaseQuery(success: boolean, durationMs: number): void {
    this.dbMetrics.queryCount++;
    updateLatency(this.dbMetrics.latency, durationMs);
    if (!success) this.dbMetrics.errorCount++;
  }

  // ── Snapshot ──────────────────────────────────────────────────────────────

  snapshot(): MetricsSnapshot {
    const apiObj: Record<string, ApiMetrics> = {};
    for (const [path, m] of this.apiMetrics.entries()) {
      apiObj[path] = { ...m, latency: { ...m.latency, samples: [] } };
    }

    const cacheObj: Record<string, CacheMetrics> = {};
    for (const [ns, m] of this.cacheMetrics.entries()) {
      cacheObj[ns] = { ...m };
    }

    return {
      capturedAt: new Date().toISOString(),
      uptime: Date.now() - this.startTime,
      api: apiObj,
      gemini: { ...this.geminiMetrics, latency: { ...this.geminiMetrics.latency, samples: [] } },
      cache: cacheObj,
      database: { ...this.dbMetrics, latency: { ...this.dbMetrics.latency, samples: [] } },
    };
  }

  /** Resets all counters. Intended for tests. */
  reset(): void {
    this.apiMetrics.clear();
    this.cacheMetrics.clear();

    this.geminiMetrics.callCount = 0;
    this.geminiMetrics.errorCount = 0;
    this.geminiMetrics.timeoutCount = 0;
    this.geminiMetrics.rateLimitCount = 0;
    this.geminiMetrics.latency = makeLatencyBucket();
    this.geminiMetrics.circuitBreakerOpen = false;

    this.dbMetrics.queryCount = 0;
    this.dbMetrics.errorCount = 0;
    this.dbMetrics.latency = makeLatencyBucket();
  }
}

// ── Singleton ──────────────────────────────────────────────────────────────

export const metrics = new MetricsCollector();
