# Phase 4 — Recommendation Engine

## Objective

Implement the 5-stage deterministic recommendation pipeline exposed via
`POST /api/recommendations`. The pipeline produces ranked, explained restaurant
recommendations from the Phase 3 database without any LLM — AI ranking is added
in Phase 5.

## Scope

| In scope | Out of scope |
|---|---|
| 5-stage deterministic pipeline | Gemini/LLM integration (Phase 5) |
| `POST /api/recommendations` endpoint | Frontend/UI |
| Zod request validation | Caching layer |
| Template-based explanations | Additional API endpoints |
| 7 new test files (63+ tests) | Rate limiting |

## Pipeline stages

| Stage | File | Responsibility |
|---|---|---|
| 1 — Hard Filter | `stages/hard-filter.ts` | Location lookup, cuisine lookup, `RestaurantRepository.filter()` |
| 2 — Candidate Generation | `stages/candidate-generator.ts` | Dedupe by name+location, composite score, sort desc, truncate |
| 3 — Deterministic Ranker | `stages/deterministic-ranker.ts` | Assign sequential ranks (Phase 5 replaces with LLM) |
| 4 — Explanation Generator | `stages/explanation-generator.ts` | Template-based human-readable explanation per recommendation |
| 5 — Response Formatter | `stages/response-formatter.ts` | Assemble final API response shape |

## Scoring formula (Stage 2)

```
score = (rating × 0.6) + (log(max(1, votes)) × 0.2) + (cuisine_match × 0.2)
```

- `rating`: 0–5 star rating from the DB
- `votes`: review count (`Math.log` avoids log(0) via `max(1, votes)`)
- `cuisine_match`: 1 if user specified a cuisine (all Stage 1 results satisfy it), else 0

## API contract

```
POST /api/recommendations
Content-Type: application/json

{
  "location":  "Koramangala",   // required
  "minRating": 4.0,             // required, 0–5
  "cuisine":   "North Indian",  // optional
  "priceMin":  200,             // optional, INR
  "priceMax":  800,             // optional, INR
  "limit":     5                // optional, 1–20
}
```

Success response (`200`):
```json
{
  "success": true,
  "data": {
    "recommendations": [{ "rank": 1, "restaurant": {...}, "cuisines": [...], "score": 3.72, "explanation": "..." }],
    "totalMatches": 23,
    "generatedAt": "2026-06-05T...",
    "aiGenerated": false
  },
  "timestamp": "..."
}
```

Empty state response:
```json
{
  "success": true,
  "data": {
    "recommendations": [],
    "totalMatches": 0,
    "generatedAt": "...",
    "aiGenerated": false,
    "message": "No matching restaurants found"
  },
  "timestamp": "..."
}
```

## File structure

```
src/
  services/recommendation/
    types.ts                     shared pipeline types
    recommendation.service.ts    pipeline orchestrator
    index.ts                     public exports
    stages/
      hard-filter.ts             Stage 1
      candidate-generator.ts     Stage 2
      deterministic-ranker.ts    Stage 3
      explanation-generator.ts   Stage 4
      response-formatter.ts      Stage 5
  validators/
    recommendation.validator.ts  Zod schemas
  repositories/
    cuisine.repository.ts        +findByRestaurantIds() batch method
  app/api/recommendations/
    route.ts                     POST handler
src/tests/
  services/
    hard-filter.test.ts
    candidate-generator.test.ts
    deterministic-ranker.test.ts
    explanation-generator.test.ts
    response-formatter.test.ts
    recommendation.service.test.ts
  api/
    recommendations.test.ts
  repositories/
    cuisine.repository.test.ts   extended with findByRestaurantIds tests
```
