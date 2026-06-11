/**
 * GET /api/health/ready
 *
 * Readiness probe — returns 200 only when all required services are available.
 * Returns 503 when the database is unreachable so load balancers can stop
 * routing traffic until the dependency recovers.
 *
 * Checks:
 *   database — SELECT 1 connectivity + latency
 *   redis    — ping connectivity (optional; skips check when REDIS_URL is absent)
 *   gemini   — whether GEMINI_API_KEY is configured (does not call the API)
 */

import { NextResponse } from 'next/server';

import { getEnv } from '@/config/env';
import { checkDatabaseHealth } from '@/database/health';
import { checkRedisHealth } from '@/database/redis-health';
import { generateRequestId } from '@/middleware/request-id';
import { createSuccessResponse } from '@/types/api';

export async function GET(): Promise<NextResponse> {
  const requestId = generateRequestId();

  const env = getEnv();
  const geminiConfigured = Boolean(env.GEMINI_API_KEY);

  const [dbHealth, redisHealth] = await Promise.all([
    checkDatabaseHealth(),
    checkRedisHealth(env.REDIS_URL),
  ]);

  const isReady = dbHealth.connected;

  const payload = {
    ready: isReady,
    checks: {
      database: {
        status: dbHealth.connected ? 'healthy' : 'unhealthy',
        latencyMs: dbHealth.latencyMs,
        ...(dbHealth.error !== undefined && { error: dbHealth.error }),
      },
      redis: {
        status: redisHealth.status,
        ...(redisHealth.latencyMs !== null && { latencyMs: redisHealth.latencyMs }),
        ...(redisHealth.error !== undefined && { error: redisHealth.error }),
      },
      gemini: {
        status: geminiConfigured ? 'configured' : 'not_configured',
      },
    },
  };

  const status = isReady ? 200 : 503;
  const res = NextResponse.json(createSuccessResponse(payload), { status });
  res.headers.set('X-Request-Id', requestId);
  return res;
}
