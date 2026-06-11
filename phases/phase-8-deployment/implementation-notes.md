# Phase 8 — Implementation Notes

## Circuit Breaker

### State machine
```
CLOSED ──(failureThreshold reached)──► OPEN ──(openTimeoutMs elapsed)──► HALF_OPEN
  ▲                                                                            │
  └────────(halfOpenSuccessThreshold successes)───────────────────────────────┘
                                                    │
                                           (any failure)
                                                    │
                                               back to OPEN
```

Defaults (configurable in `src/config/app.config.ts`):
- `failureThreshold: 5` — open after 5 consecutive failures
- `openTimeoutMs: 30_000` — try again after 30 s
- `halfOpenSuccessThreshold: 2` — close after 2 consecutive successes

### Integration with GeminiService
`GeminiService.rankCandidates()` wraps the API call in `breaker.call()`. On
`CircuitOpenError`, the error is re-thrown as a `GeminiError('API_ERROR')` so
`RecommendationService` falls back to deterministic ranking transparently.

Metrics are emitted on every Gemini call: success latency, error type
(TIMEOUT / RATE_LIMIT / API_ERROR), and circuit breaker state.

## Monitoring

### MetricsCollector
In-process singleton (`src/monitoring/metrics.ts`). No external dependency.

Key design decisions:
- Samples capped at 1000 per endpoint to bound memory
- `snapshot()` strips the raw samples array to avoid leaking timings in logs
- `reset()` provided for test isolation
- Hit rate computed lazily on every cache event (not at snapshot time)

### Tracked signals
| Signal | Method | What it measures |
|--------|--------|-----------------|
| API latency | `recordApiRequest(path, status, durationMs)` | Per-path P50/P95, error rate |
| Gemini latency | `recordGeminiCall(success, durationMs, errorType)` | Call count, timeout/rate-limit split |
| Cache hit rate | `recordCacheHit/Miss(namespace)` | Hit rate per cache namespace |
| DB query time | `recordDatabaseQuery(success, durationMs)` | Query count, error count, latency |

## Environment Validation

### `validateProductionEnv(env)`
Enforces that `DATABASE_URL` is set before production traffic is served.
Throws a single error listing ALL missing variables (not just the first one).

### `redactEnv(env)`
Produces a loggable copy of the env object with `GEMINI_API_KEY`,
`DATABASE_URL`, `REDIS_URL`, and `SENTRY_DSN` replaced by `'[REDACTED]'`.
Iterates over the full schema key list (not `Object.entries(env)`) because
Zod omits undefined optional keys from the parsed object.

## Security Headers (next.config.ts)

Applied to all routes via `headers()`:
- `X-Content-Type-Options: nosniff` — prevents MIME sniffing
- `X-Frame-Options: DENY` — prevents clickjacking
- `X-XSS-Protection: 1; mode=block` — legacy XSS filter
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Cache-Control: no-store` on `/api/*` — prevents response caching

`poweredByHeader: false` in production prevents disclosing Next.js version.

## Redis Health Check

`checkRedisHealth(redisUrl)`:
- If `redisUrl` is absent → `{ status: 'not_configured' }`
- If URL is not Upstash format → `{ status: 'not_configured' }` (can't HTTP-ping native TCP Redis without the full client)
- If Upstash ping succeeds → `{ status: 'healthy', latencyMs }`
- On any error → `{ status: 'unhealthy', error }` — never throws

Redis unhealthy does **not** make the readiness probe return 503 — only the
database is a hard dependency. Redis is optional (the app falls back to
in-memory cache).

## CI/CD

### `ci.yml`
Runs on every PR and push to main. Jobs:
1. `lint` — ESLint
2. `type-check` — `tsc --noEmit`
3. `test` — `vitest run --coverage` (enforces 80% thresholds)
4. `test-e2e` — E2E tests (parallel with test job)
5. `build` — `next build` (depends on lint + type-check + test)

### `deploy.yml`
Triggered on merge to main or manual dispatch. Requires all CI jobs to pass
via `needs: ci-gate`. Steps:
1. Pull Vercel environment variables
2. `vercel build --prod` (uses pulled env)
3. `vercel deploy --prebuilt --prod`
4. Smoke-test: `curl /api/health` → assert HTTP 200
5. Post summary to GitHub step summary

### Required Secrets
| Secret | Where to create |
|--------|----------------|
| `VERCEL_TOKEN` | https://vercel.com/account/tokens |
| `VERCEL_ORG_ID` | Vercel project settings |
| `VERCEL_PROJECT_ID` | Vercel project settings |
