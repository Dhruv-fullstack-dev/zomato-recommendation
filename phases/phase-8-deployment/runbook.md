# Production Runbook

## Health Endpoints

| Endpoint | Purpose | Expected |
|----------|---------|---------|
| `GET /api/health` | Liveness — is the app process running? | Always 200 |
| `GET /api/health/ready` | Readiness — are dependencies available? | 200 / 503 |

## Common Incidents

### Database Unreachable

**Symptoms**: `/api/health/ready` returns 503. All recommendation requests fail with 500.

**Checks**:
1. Verify `DATABASE_URL` is set correctly in Vercel environment
2. Check database provider status (Neon / Supabase dashboard)
3. Check connection limit — Vercel serverless functions spin up many connections:
   ```sql
   SELECT count(*) FROM pg_stat_activity;
   ```
4. Check that SSL is required: `sslmode=require` in connection string

**Resolution**:
- If DB is down: wait for provider recovery or fail over to a replica
- If connection pool exhausted: reduce `max` in `createPool()` or enable connection pooling (pgBouncer/Neon pooled connection)
- If SSL misconfigured: update `DATABASE_URL` in Vercel → redeploy

---

### Gemini Circuit Breaker Tripped

**Symptoms**: All recommendations return `aiGenerated: false`. Circuit breaker metrics show `circuitBreakerOpen: true`.

**Checks**:
1. Check Google AI API status at https://status.cloud.google.com
2. Check `GEMINI_API_KEY` is set and valid in Vercel environment
3. Check request logs for HTTP 429 (rate limit) or 503 (API unavailable) patterns

**Resolution**:
- The breaker auto-recovers after 30 seconds (configurable via `CIRCUIT_BREAKER_CONFIG.openTimeoutMs`)
- If rate-limited: wait for the Google AI quota window to reset (usually 1 minute)
- Recommendations continue to work via deterministic fallback — no action required for end users
- If API key expired: rotate key in Google AI Studio, update Vercel environment variable, redeploy

---

### High Latency on /api/recommendations

**Symptoms**: P95 latency > 1000ms. Users report slow responses.

**Checks**:
1. Check database query latency in metrics: `database.latency.p95`
2. Check Gemini call latency: `gemini.latency.p95`
3. Check cache hit rate: `cache['recommendations'].hitRate` — should be > 0.5 in steady state

**Resolution**:
- If DB slow: add index on `(location_id, rating)` in `restaurants` table (check `EXPLAIN ANALYZE`)
- If Gemini slow: reduce `timeoutMs` in `GeminiService` config to fail faster and fall back sooner
- If cache cold: cache TTL is 15 minutes (`RECOMMENDATION_CONFIG.cacheTtlSeconds = 900`) — normal on cold start

---

### Rate Limit False Positives

**Symptoms**: Users report 429 errors despite low traffic.

**Checks**:
1. Check `X-Forwarded-For` header handling — Vercel may forward multiple IPs
2. Current limit: 20 requests/minute per IP (`API_CONFIG.rateLimitPerMinute`)

**Resolution**:
- The rate limiter uses the first IP in `X-Forwarded-For` — valid for Vercel
- If behind an additional proxy that changes the IP header, update `getClientIp()` in `src/middleware/request-id.ts`
- To raise the limit: update `rateLimitPerMinute` in `src/config/app.config.ts` and redeploy

---

## Rollback Procedure

### Immediate rollback (Vercel)
```bash
# List recent deployments
vercel ls

# Roll back to a previous deployment
vercel rollback <deployment-url-or-id>
```

### Database rollback
```bash
# Roll back the most recent migration
NODE_ENV=production DATABASE_URL=<url> npm run db:migrate -- --rollback
```

**WARNING**: Only roll back migrations if the new schema is causing the incident.
Always take a database snapshot before rolling back schema changes.

### Emergency env var update
```bash
vercel env rm DATABASE_URL production
vercel env add DATABASE_URL production
# Enter new value
vercel redeploy --prod
```

## Monitoring Checklist (after every deploy)

1. `GET /api/health` → 200 ✓
2. `GET /api/health/ready` → 200 ✓
3. `POST /api/recommendations` with a test request → 200 with recommendations ✓
4. Check Vercel function logs for error patterns

## Escalation

| Severity | Condition | Action |
|----------|-----------|--------|
| P0 — Total outage | `/api/health` returns non-200 or times out | Immediate rollback |
| P1 — Degraded | `/api/health/ready` 503 for > 5 minutes | Investigate DB/Redis |
| P2 — Partial | `aiGenerated: false` on all responses | Check Gemini circuit breaker |
| P3 — Performance | P95 > 2 s for > 10 minutes | Check DB indexes, cache hit rate |
