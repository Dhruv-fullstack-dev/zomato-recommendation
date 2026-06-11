# Phase 2 — Implementation Notes

## Key Design Decisions

### 1. Zod v4 with `z.preprocess` for CSV coercion

CSV parsers yield all values as strings. Rather than pre-processing before Zod or using
`z.coerce`, we wrap every field with `z.preprocess` so the coercion is co-located with the
schema definition. This makes the schema self-documenting and keeps the validator layer simple.

```typescript
const nullableStr = z.preprocess(
  (v) => (v == null || v === '' ? null : String(v)),
  z.string().nullable(),
);

const requiredStr = z.preprocess(
  (v) => (v == null || v === '' ? undefined : String(v).trim()),
  z.string({ error: 'Field is required' }).min(1, 'Field must not be blank'),
);
```

Note: Zod v4 removed `required_error` — use the `error` key instead.

### 2. Cleaning vs Validation separation

Validation (Zod) only checks that required fields are present and that optional fields are
coercible. **No domain logic lives in the schema.** Domain transformations (rating parsing,
cost range splitting, cuisine tokenisation) all happen in the dedicated cleaner modules. This
means each cleaner is independently testable.

### 3. Deduplication strategy

Key: `${name.toLowerCase()}::${location.toLowerCase()}`. When two records collide we keep the
one with higher `votes` because vote count is the most reliable proxy for data quality and
recency in the Zomato dataset (a popular restaurant accumulates more reviews over time).

### 4. UUID generation

`crypto.randomUUID()` is a built-in Node.js API (available since Node 14.17.0). No external
`uuid` package is needed, which reduces the dependency surface.

### 5. Cost range detection

The critical disambiguation between a thousands separator (`"1,200"`) and a comma-separated
range (`"300, 600"`) is the space after the comma. Plain thousands separators have no space;
ranges always include a space. The regex `^([\d,]+),\s+([\d,]+)$` handles this reliably.

### 6. Pipeline `dryRun` flag

The pipeline accepts a `dryRun: true` option that skips all `fs.writeFile` calls and returns
`exportStats: null`. This is used in tests to avoid writing to the filesystem and makes the
pipeline safe to call in CI environments that don't have write access to `data/`.

### 7. Fixture fallback in CLI

The CLI (`scripts/ingest.ts`) falls back to `src/ingestion/fixtures/sample-dataset.json` when
no `--input` argument is supplied. This ensures `npm run ingest` is always runnable in
development or CI without needing the 574 MB production CSV.

## Zod v4 API Changes

Zod 4 (released alongside this phase) introduced breaking changes:

| Zod v3                                | Zod v4                       |
| ------------------------------------- | ---------------------------- |
| `z.string({ required_error: 'msg' })` | `z.string({ error: 'msg' })` |
| `.error.issues`                       | `.error.issues` (unchanged)  |
| `z.ZodError`                          | `z.ZodError` (unchanged)     |

## ESLint import/order Rule

All imports must follow this order with blank lines between groups:

```
1. Node built-ins  (fs, path, os — alphabetical)
2. External libs   (csv-parse, zod, vitest — alphabetical)
3. Internal (@/…)  (alphabetical)
4. Relative value imports  (./foo, ../bar — alphabetical)
5. Relative type imports   (import type — after value imports)
```

The `lint:fix` command auto-fixes ordering violations.

## Notable Gotchas

- The `.next/types/` directory had duplicate files (`routes.d 2.ts`, `cache-life.d 2.ts`) left
  from a prior build. These caused TypeScript duplicate identifier errors. They were deleted
  manually; the Next.js build regenerates them correctly.

- The `Vitest 4.x` startup requires `node:util.styleText` (available from Node 22). We use
  Vitest 2.1.9 which is compatible with Node 20.18.0 LTS.
