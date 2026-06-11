# Phase 4 — Implementation Notes

## Key design choices

### Deterministic pipeline with Phase 5 seam

Stage 3 (`deterministic-ranker.ts`) simply assigns ranks in score order from Stage 2.
Phase 5 will replace this stage with an LLM reranker. The rest of the pipeline
(Stages 4–5) is unchanged between phases — only Stage 3 is swapped.

### Cuisine batch-fetch in Stage 2

Stage 1 returns raw `RestaurantRow[]` with no cuisine names. Rather than N+1 queries
(one per restaurant), Stage 2 calls `CuisineRepository.findByRestaurantIds(ids)` once:

```sql
SELECT rc.restaurant_id, c.name_normalized
FROM restaurant_cuisines rc
JOIN cuisines c ON c.id = rc.cuisine_id
WHERE rc.restaurant_id = ANY($1::uuid[])
ORDER BY rc.restaurant_id, c.name_normalized
```

This single query returns all cuisines for all candidates, grouped by restaurant.
The result is assembled into a `Map<restaurantId, string[]>` before scoring.

The batch fetch happens after Stage 2 deduplication — so we only fetch cuisines for
the unique set (not all 50 raw Stage 1 results), then again truncate to the `limit`
(default 20). This keeps the query payload minimal.

### cuisine_match scoring

The cuisine_match term in the scoring formula (`cuisine_match × 0.2`) equals 1 when
the user specified a cuisine — safe because Stage 1 already filtered results to
restaurants that serve that cuisine. When no cuisine is specified, `cuisine_match = 0`
for all candidates.

This means the cuisine_match term does not affect relative ordering between candidates
(it adds the same constant to all). Its purpose is to widen the score gap between
cuisine-matched and non-matched results, which matters in Phase 5 when the LLM ranker
will see scores from both cuisine-filtered and unfiltered queries.

### Location normalisation

User input is normalised via `normaliseLocation()` from Phase 2's location cleaner
before the DB lookup. This maps aliases (`"HSR"` → `"hsr layout"`) and normalises
whitespace and case — matching exactly how locations were stored during `db:seed`.

If the normalised location is not found in the DB, Stage 1 returns immediately with
`totalMatches: 0` (no fuzzy fallback in Phase 4 — a future improvement could use
`LocationRepository.search()`).

### Unknown cuisine handling

If the user specifies a cuisine that doesn't exist in the `cuisines` table, Stage 1
finds no `cuisineRow`, passes `undefined` for `cuisineIds` to `RestaurantRepository.filter()`,
and gets back 0 rows. This is correct — an unknown cuisine has no DB matches.
The distinction between "location not found" and "cuisine not found" is internal;
both produce a `{ message: "No matching restaurants found" }` response.

### Template explanation format

Stage 4 generates explanations using simple string templates:

```
"{ratingLabel} {cuisine} restaurant in {location} with {votes} votes [and fits your preferred budget]."
```

Rating labels: "Highly rated" (≥4.5), "Well-rated" (≥4.0), "Solid" (≥3.5), "Decent" (<3.5).
The budget clause is only appended when `priceMin` or `priceMax` was specified.

### totalMatches vs recommendations.length

`totalMatches` reflects how many rows the DB returned from Stage 1 (before Stage 2
deduplication and truncation). This is the raw match count — useful for the frontend
to show "Found 23 restaurants matching your criteria, showing top 5."

### Error handling in the API route

Two explicit 400 paths:
1. `INVALID_JSON` — `request.json()` throws (malformed body)
2. `VALIDATION_ERROR` — Zod schema fails (missing/invalid fields)

A 500 path is intentionally absent in Phase 4. Any unexpected error propagates to
Next.js's built-in error boundary. Phase 5 / production hardening can add explicit
500 handling.

## Config values used from app.config.ts

| Constant | Value | Usage |
|---|---|---|
| `RECOMMENDATION_CONFIG.maxHardFilterResults` | 50 | Stage 1 DB query LIMIT |
| `RECOMMENDATION_CONFIG.maxCandidatesForLlm` | 20 | Stage 2 default truncation |
