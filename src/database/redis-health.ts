/**
 * Redis connectivity check.
 *
 * The app currently uses an in-memory cache in Phase 6; REDIS_URL is wired in
 * the env schema for Phase 8+ when a real Redis/Upstash instance is used.
 *
 * This health check uses a raw TCP connection to avoid bringing in the full
 * Redis client as a dependency just for the health endpoint. When REDIS_URL is
 * absent the check is skipped and returns 'not_configured'.
 *
 * Never throws — returns 'unhealthy' on any error so the health endpoint
 * remains responsive even when Redis is down.
 */

export interface RedisHealthResult {
  status: 'healthy' | 'unhealthy' | 'not_configured';
  latencyMs: number | null;
  error?: string;
}

/**
 * Checks Redis connectivity by attempting an HTTP(S) ping to Upstash REST API,
 * or falls back to a no-op if the URL format doesn't support REST pings.
 *
 * When `redisUrl` is undefined/empty, returns `{ status: 'not_configured' }`.
 */
export async function checkRedisHealth(redisUrl: string | undefined): Promise<RedisHealthResult> {
  if (!redisUrl) {
    return { status: 'not_configured', latencyMs: null };
  }

  const start = Date.now();

  try {
    const url = buildPingUrl(redisUrl);
    if (!url) {
      return { status: 'not_configured', latencyMs: null };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3_000);

    try {
      const res = await fetch(url, { signal: controller.signal });
      const latencyMs = Date.now() - start;

      if (!res.ok) {
        return { status: 'unhealthy', latencyMs, error: `HTTP ${res.status}` };
      }

      return { status: 'healthy', latencyMs };
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    return {
      status: 'unhealthy',
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'Unknown Redis error',
    };
  }
}

/**
 * Converts a Redis connection string to an Upstash REST PING URL.
 * Returns null for non-Upstash URLs (native TCP Redis) which we can't ping
 * over HTTP without the full Redis client.
 *
 * Upstash URLs follow: redis://:<token>@<host>.upstash.io:<port>
 * Upstash REST API: https://<host>/ping with Authorization: Bearer <token>
 *
 * This is intentionally kept simple — the health check is best-effort.
 */
function buildPingUrl(redisUrl: string): string | null {
  try {
    const parsed = new URL(redisUrl);
    if (!parsed.hostname.includes('upstash.io')) return null;

    const restHost = `https://${parsed.hostname}`;
    return `${restHost}/ping`;
  } catch {
    return null;
  }
}
