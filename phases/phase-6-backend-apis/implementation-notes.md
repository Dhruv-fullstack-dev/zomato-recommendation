# Phase 6 — Implementation Notes

## Middleware as utilities, not HOF wrappers

Middleware lives in `src/middleware/` as plain utility functions rather than higher-order
function wrappers. Route handlers call them explicitly:

```typescript
const requestId = generateRequestId();
if (!_rateLimiter.check(getClientIp(request))) { return 429; }
// ... business logic ...
logRequest(requestId, 'POST', '/api/recommendations', 200, elapsed);
res.headers.set('X-Request-Id', requestId);
```

This approach keeps route handler signatures unchanged (no wrapping), avoids test complexity
with HOF unwrapping, and makes the middleware flow explicit to readers.

## Rate limiter design

`RateLimiter` uses a fixed-window counter per IP address. Each entry tracks
`{ count, windowStart }`. When `now - windowStart > windowMs`, the window resets
automatically on the next `check()` call — no background timer needed.

Each route that needs rate limiting creates its own module-level singleton via
`createRateLimiter()`, which reads `API_CONFIG.rateLimitPerMinute = 20` and a
60-second window. Separate singletons mean a burst on `/metadata/locations` cannot
consume the limit for `/recommendations`.

## Request ID format

```typescript
`req_${crypto.randomUUID().replace(/-/g, '')}` // e.g. req_550e8400e29b41d4a716446655440000
```

UUID v4 is stripped of hyphens to keep the ID compact while preserving 128-bit entropy.
Node 20's built-in `crypto.randomUUID()` is used directly (no third-party package).

## Metadata search: locations vs cuisines

| Endpoint | Search mechanism |
|---|---|
| `/metadata/locations` | pg_trgm similarity (`%` operator, GIN index). Calls `LocationRepository.search(query, 100)`. |
| `/metadata/cuisines` | In-memory `String.includes()` on `display_name` and `name_normalized`. |

Cuisines use client-side filtering because: (a) there are typically fewer than 50 unique
cuisines, (b) adding a DB search method to `CuisineRepository` would be disproportionate for
Phase 6, and (c) the full result set is cached in memory anyway.

## Metadata caching

Module-level `InMemoryCache` singletons with 5-minute TTL (shorter than the 15-minute
recommendation cache since location/cuisine data is expected to be more stable).

Cache key format: `{entity}:{page}:{pageSize}:{search}` e.g. `locations:1:20:koram`.

## Readiness vs liveness distinction

| Probe | Endpoint | HTTP on dependency failure |
|---|---|---|
| Liveness | `GET /api/health` | Always 200 — the process is alive |
| Readiness | `GET /api/health/ready` | 503 when DB unreachable |

The liveness probe now includes `gemini: 'configured' | 'not_configured'` to give ops
visibility into whether AI ranking is active without checking env vars separately.

The readiness probe returns a `checks` object rather than just a boolean so load balancers
and dashboards can see which dependency caused the not-ready state.

## Vitest hoisting gotcha (fixed)

Referencing a `const` mock variable inside a `vi.mock()` factory throws
`ReferenceError: Cannot access before initialization` because `vi.mock()` is hoisted
above all variable declarations.

Solution: use `vi.hoisted()` to declare mocks that need to be referenced inside factories:

```typescript
const mockCheck = vi.hoisted(() => vi.fn());

vi.mock('@/middleware/rate-limit', () => ({
  createRateLimiter: vi.fn().mockReturnValue({ check: mockCheck, reset: vi.fn() }),
}));
```

`vi.hoisted()` executes its callback during the hoisting phase, so the returned value
is available when the mock factory runs.

## Module-level cache pollution in route tests

Route files create `InMemoryCache` singletons at module load time. Tests in the same
Vitest worker share the module registry, so a cached result from one test leaks into
the next. Fix: mock `@/services/ai/cache` in route handler test files to return a
no-op cache (`get: vi.fn().mockReturnValue(null)`, `set: vi.fn()`). This ensures each
test hits the repository mock and gets fresh data.
