/**
 * GET /api/health
 *
 * Liveness probe used by:
 *   - Deployment platform (Vercel) to confirm the app is running
 *   - Monitoring dashboards to track uptime
 *   - CI smoke tests after each deployment
 *
 * Always returns HTTP 200 — the app process is alive.
 * A DB outage returns { database: 'disconnected' } rather than an error;
 * the monitoring layer decides severity. See /api/health/ready for a probe
 * that returns 503 when dependencies are down.
 */

import { NextResponse } from 'next/server';

import { APP_PHASE, APP_VERSION } from '@/config/app.config';
import { getEnv } from '@/config/env';
import { checkDatabaseHealth } from '@/database/health';
import { generateRequestId } from '@/middleware/request-id';
import { createSuccessResponse } from '@/types/api';

interface HealthStatus {
  status: 'healthy';
  phase: string;
  version: string;
  timestamp: string;
  database: 'connected' | 'disconnected';
  database_latency_ms: number | null;
  gemini: 'configured' | 'not_configured';
}

export async function GET(): Promise<NextResponse> {
  const requestId = generateRequestId();
  const dbHealth = await checkDatabaseHealth();
  const env = getEnv();

  const payload: HealthStatus = {
    status: 'healthy',
    phase: APP_PHASE,
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
    database: dbHealth.connected ? 'connected' : 'disconnected',
    database_latency_ms: dbHealth.latencyMs,
    gemini: env.GEMINI_API_KEY ? 'configured' : 'not_configured',
  };

  const res = NextResponse.json(createSuccessResponse(payload), { status: 200 });
  res.headers.set('X-Request-Id', requestId);
  return res;
}
