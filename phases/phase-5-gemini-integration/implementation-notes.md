# Phase 5 — Implementation Notes

## No SDK — native fetch to Gemini REST API

Rather than installing `@google/generative-ai`, `GeminiService` calls the Gemini
`generateContent` endpoint directly via Node 20's built-in `fetch`:

```
POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={apiKey}
```

Advantages: zero new dependencies, straightforward to mock in tests via
`vi.stubGlobal('fetch', vi.fn())`, no version-compatibility risk with the SDK.

`generationConfig: { responseMimeType: 'application/json' }` instructs Gemini to
return raw JSON (no markdown fences), simplifying parsing.

## Timeout via AbortController

```typescript
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), this.timeoutMs);
fetch(url, { ..., signal: controller.signal });
```

When the timer fires, fetch rejects with an `AbortError`. The catch block detects
`err.name === 'AbortError'` and re-throws `GeminiError('TIMEOUT')`.

## Anti-hallucination in ResponseParser

After Zod schema validation, every `restaurantId` in the AI response is cross-checked
against the candidate set:

```typescript
const validIds = new Set(candidates.map(c => c.restaurant.id));
const hallucinated = result.data.recommendations
  .filter(r => !validIds.has(r.restaurantId));
if (hallucinated.length > 0) throw new GeminiError('...hallucinated...', 'INVALID_RESPONSE');
```

This prevents Gemini from slipping in restaurants the system doesn't know about.

## Dependency injection for testability

`RecommendationService` receives `IGeminiService` and `ICache<T>` interfaces (not
concrete classes) via constructor injection:

```typescript
constructor(
  private readonly locationRepo: LocationRepository,
  private readonly cuisineRepo: CuisineRepository,
  private readonly restaurantRepo: RestaurantRepository,
  private readonly geminiService?: IGeminiService,   // Phase 5
  private readonly cache?: ICache<RecommendationResponse>, // Phase 5
) {}
```

Tests pass plain mock objects (`{ rankCandidates: vi.fn() }`) without importing the
concrete `GeminiService` class.

## Cache key design

```typescript
function buildCacheKey(request: RecommendationRequest): string {
  return [
    request.location.toLowerCase().trim(),
    String(request.minRating),
    (request.cuisine ?? '').toLowerCase().trim(),
    String(request.priceMin ?? ''),
    String(request.priceMax ?? ''),
  ].join('|');
}
```

`limit` is excluded from the cache key per the spec ("location + rating + cuisine +
budget"). Different `limit` values share the same cached full result — this is
acceptable because Stage 2 truncates to `limit` before caching, so cached results
already reflect the requested limit.

## Module-level cache singleton in route.ts

```typescript
const _cache = new InMemoryCache<RecommendationResponse>(
  RECOMMENDATION_CONFIG.cacheTtlSeconds * 1000,  // 15 minutes
);
```

The `_cache` is a module-level variable, shared across requests within the same
server process. In Next.js App Router (serverless), this resets on cold start —
acceptable for Phase 5. Phase 6 will replace it with Redis for persistence.

## Graceful degradation

When `GEMINI_API_KEY` is absent from `process.env`, the route handler skips creating
`GeminiService` and passes `undefined` to `RecommendationService`. The service
always produces a valid response — deterministic if no Gemini, AI if Gemini is
available and succeeds.

The existing Phase 4 tests remain green without any changes because:
1. `runResponseFormatter` now takes `aiGenerated = false` as a default parameter
2. `RecommendationService` works unchanged when only 3 constructor args are passed
3. The API route test mocks `RecommendationService` entirely

## `GEMINI_MODEL` env var

Added to the Zod env schema with `.default('gemini-2.0-flash')`:
```typescript
GEMINI_MODEL: z.string().min(1).default('gemini-2.0-flash'),
```

The type is now `string` (non-optional) — always has a value. The route handler
reads `env.GEMINI_MODEL` directly without a `?? 'gemini-2.0-flash'` fallback.
