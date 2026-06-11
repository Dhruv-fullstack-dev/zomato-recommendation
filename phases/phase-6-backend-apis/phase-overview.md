# Phase 6 — Backend APIs

## Objective

Expose the recommendation engine and dataset metadata through a production-ready API surface.
Add rate limiting, request tracking, and structured logging across all endpoints.

## Scope

| In scope | Out of scope |
|---|---|
| Rate limiting (in-memory per-IP, sliding window) | Frontend / UI |
| Request ID header (`X-Request-Id`) on all responses | Redis caching |
| Structured request logging | Deployment / monitoring setup |
| `GET /api/metadata/locations` (paginated + search) | Personalization features |
| `GET /api/metadata/cuisines` (paginated + search) | |
| `GET /api/health/ready` (readiness probe — 503 on DB down) | |
| `GET /api/health` updated (Gemini availability field) | |
| `POST /api/recommendations` updated (rate limiting + request ID) | |

## API reference

### POST /api/recommendations

Unchanged from Phase 5 except:
- Rate-limited to `API_CONFIG.rateLimitPerMinute` (20) per IP per minute
- Returns `X-Request-Id` header on every response
- Returns `Retry-After: 60` and `429 RATE_LIMIT_EXCEEDED` when limited

### GET /api/metadata/locations

```
Query params:
  page      integer  ≥1          (default 1)
  pageSize  integer  1–100       (default 20)
  search    string               (optional — triggers trigram fuzzy search)

Response 200:
{
  "success": true,
  "data": {
    "items": [{ "id": "uuid", "name": "Koramangala", "city": "Bangalore" }, ...],
    "pagination": { "page", "pageSize", "totalItems", "totalPages", "hasNextPage", "hasPreviousPage" }
  }
}

Error 400: VALIDATION_ERROR — invalid page/pageSize
Error 429: RATE_LIMIT_EXCEEDED
Error 500: INTERNAL_ERROR
```

### GET /api/metadata/cuisines

```
Query params: same as /metadata/locations (search is case-insensitive substring match)

Response 200:
{
  "success": true,
  "data": {
    "items": [{ "id": "uuid", "name": "North Indian" }, ...],
    "pagination": { ... }
  }
}
```

### GET /api/health

Returns 200 always (liveness probe). New field added:
```json
{ "gemini": "configured" | "not_configured" }
```

### GET /api/health/ready

Returns 200 when all dependencies are available; 503 when the DB is down.

```json
{
  "success": true,
  "data": {
    "ready": true,
    "checks": {
      "database": { "status": "healthy", "latencyMs": 5 },
      "gemini": { "status": "configured" | "not_configured" }
    }
  }
}
```

## Middleware utilities (`src/middleware/`)

| Module | Exports | Purpose |
|---|---|---|
| `rate-limit.ts` | `RateLimiter`, `createRateLimiter()` | In-memory sliding-window counter per IP |
| `request-id.ts` | `generateRequestId()`, `getClientIp()` | UUID request ID + IP extraction |
| `logger.ts` | `logRequest()` | JSON-structured request logging to console |
| `index.ts` | re-exports above | Single import point |

## Architecture

```
Client request
  │
  ├─ getClientIp() → check RateLimiter
  │     blocked → 429 + X-Request-Id + Retry-After
  │
  ├─ generateRequestId() → attached to all responses
  │
  ├─ business logic (validate → DB/cache → format)
  │
  └─ logRequest() → JSON line to stdout
```
