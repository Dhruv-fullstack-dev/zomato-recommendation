# Phase 5 — Gemini Integration

## Objective

Replace the deterministic Stage 3 ranker with Google Gemini AI while keeping the Phase 4
deterministic path as a fallback. Add in-memory response caching (TTL 15 minutes).

## Scope

| In scope | Out of scope |
|---|---|
| GeminiService (REST API via native fetch) | Frontend/UI |
| PromptBuilder — structured ranking prompt | Redis caching (Phase 6) |
| ResponseParser — Zod validation + anti-hallucination | Deployment configuration |
| In-memory TTL cache (15 min) | Personalization / user profiles |
| Deterministic fallback on any Gemini failure | Rate-limiting middleware |
| `aiGenerated: boolean` flag in response | |

## Architecture

```
POST /api/recommendations
        │
        ▼
  Stage 1: Hard Filter (DB)
        │
        ▼
  Stage 2: Candidate Generation (score + dedupe + truncate)
        │
        ├── GEMINI_API_KEY set? ─── YES ──► GeminiService.rankCandidates()
        │                                         │ success → aiGenerated: true
        │                                         │ any failure → fallback ──┐
        │                                                                     │
        └── GEMINI_API_KEY absent? ─── YES ──────────────────────────────────┤
                                                                              ▼
                                                              Stage 3: DeterministicRanker
                                                                aiGenerated: false
        │
        ▼
  Stage 4: Explanation Generation
        │
        ▼
  Stage 5: Response Formatting → InMemoryCache.set()
```

## API response changes

`aiGenerated` field type widened from `false` (literal) to `boolean`:

```json
// With Gemini
{ "aiGenerated": true, "recommendations": [...] }

// Fallback / no key
{ "aiGenerated": false, "recommendations": [...] }
```

## Fallback triggers

| Trigger | GeminiError code |
|---|---|
| Request timeout (10 s) | `TIMEOUT` |
| HTTP 429 | `RATE_LIMIT` |
| Any other HTTP error | `API_ERROR` |
| Empty response body | `EMPTY_RESPONSE` |
| Non-JSON text returned | `INVALID_RESPONSE` |
| Zod schema mismatch | `INVALID_RESPONSE` |
| Hallucinated restaurant IDs | `INVALID_RESPONSE` |

## Environment

| Variable | Required | Default |
|---|---|---|
| `GEMINI_API_KEY` | optional | — (deterministic fallback) |
| `GEMINI_MODEL` | optional | `gemini-2.0-flash` |

## File structure

```
src/
  services/ai/
    types.ts          GeminiError, GeminiRankingInput, AiRankingResponse, ICache, IGeminiService
    cache.ts          InMemoryCache<T>
    prompt-builder.ts buildPrompt()
    response-parser.ts parseAiResponse() + Zod schemas
    gemini.service.ts  GeminiService (fetch-based, no SDK)
    index.ts           public exports
  services/recommendation/
    recommendation.service.ts  (updated) Gemini integration + cache
    stages/response-formatter.ts (updated) aiGenerated param with default
    types.ts                    (updated) aiGenerated: boolean
  app/api/recommendations/
    route.ts           (updated) GeminiService instantiation + _cache singleton
  config/
    env.ts             (updated) GEMINI_MODEL field with default
src/tests/
  services/
    prompt-builder.test.ts
    gemini.service.test.ts
    response-parser.test.ts
    cache.test.ts
    recommendation.service.gemini.test.ts
```
