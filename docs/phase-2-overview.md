# Phase 2 — Dataset Ingestion: Overview

## Goal

Implement a production-quality ETL pipeline that transforms raw Zomato restaurant data from a
CSV (or JSON) file into clean, deduplicated, UUID-tagged records with a machine-readable quality
report. This phase does **not** touch the database, the recommendation engine, or the frontend.

## Architecture

```
src/ingestion/
├── types/
│   ├── raw.types.ts          RestaurantRaw, RawValidationError
│   ├── processed.types.ts    RestaurantCleaned, RestaurantNormalized
│   ├── pipeline.types.ts     PipelineOptions, PipelineResult, stage-level Stats
│   ├── report.types.ts       DataQualityReport, RatingBucket, FrequencyEntry
│   └── index.ts              Barrel export
│
├── validators/
│   ├── raw-schema.ts         Zod schema for raw CSV rows
│   └── dataset.validator.ts  DatasetValidator class
│
├── cleaners/
│   ├── rating.cleaner.ts     "4.1/5" → 4.1, "NEW" → null
│   ├── cost.cleaner.ts       "1,200" → 1200, "300, 600" → range
│   ├── cuisine.cleaner.ts    "North Indian, Mughlai" → ["north indian","mughlai"]
│   ├── location.cleaner.ts   trim + lowercase + alias normalisation
│   ├── phone.cleaner.ts      extract first number, normalise whitespace
│   └── record.cleaner.ts     RecordCleaner orchestrator
│
├── normalizers/
│   └── restaurant.normalizer.ts  Add UUID + ingested_at
│
├── deduplicators/
│   └── deduplicator.ts       name::location key, keep highest votes
│
├── loaders/
│   └── dataset.loader.ts     loadCSV / loadJSON / loadDataset dispatch
│
├── reports/
│   └── quality.report.ts     buildReport, reportToJson, reportToMarkdown
│
├── transformers/
│   └── pipeline.ts           DatasetPipeline — full 7-stage orchestration
│
├── fixtures/
│   ├── sample-restaurant.json  Single Jalsa record (unit-test fixture)
│   └── sample-dataset.json     6-record set incl. duplicate + invalid row
│
└── index.ts                  Public API barrel export
```

## Pipeline Stages

| Stage          | Input                 | Output                   | Key action                        |
| -------------- | --------------------- | ------------------------ | --------------------------------- |
| 1. Load        | file path             | `unknown[]`              | CSV → objects, JSON → array       |
| 2. Validate    | `unknown[]`           | `{valid, invalid}`       | Zod strict parse; collect errors  |
| 3. Clean       | `RestaurantRaw[]`     | `RestaurantCleaned[]`    | Type coerce, normalise strings    |
| 4. Deduplicate | `RestaurantCleaned[]` | `RestaurantCleaned[]`    | name+location key; keep max votes |
| 5. Normalize   | `RestaurantCleaned[]` | `RestaurantNormalized[]` | UUID + ingested_at                |
| 6. Report      | all stats + records   | `DataQualityReport`      | Compute quality metrics           |
| 7. Export      | report + records      | files on disk            | 4 JSON/MD output files            |

## Output Files

| File                      | Path                                         |
| ------------------------- | -------------------------------------------- |
| Cleaned records           | `data/processed/restaurants.cleaned.json`    |
| Normalized records        | `data/processed/restaurants.normalized.json` |
| Quality report (JSON)     | `data/reports/data-quality-report.json`      |
| Quality report (Markdown) | `data/reports/data-quality-report.md`        |

## CLI

```bash
npm run ingest                          # uses fixture dataset
npm run ingest -- --input path/to.csv   # explicit CSV or JSON
npm run ingest -- --dry-run             # skip writing files
```

## Test Coverage

Seven test files covering all ingestion modules:

| File                   | Modules                                               |
| ---------------------- | ----------------------------------------------------- |
| `validators.test.ts`   | RestaurantRawSchema, DatasetSchema, DatasetValidator  |
| `cleaners.test.ts`     | rating, cost, cuisine, location, phone, RecordCleaner |
| `normalizer.test.ts`   | RestaurantNormalizer                                  |
| `deduplicator.test.ts` | Deduplicator                                          |
| `loader.test.ts`       | loadCSV, loadJSON, loadDataset                        |
| `report.test.ts`       | buildReport, reportToJson, reportToMarkdown           |
| `pipeline.test.ts`     | DatasetPipeline end-to-end                            |

Total: **215 passing tests** across Phase 1 + Phase 2.

## What Phase 2 Does NOT Include

- Database schema or migrations (Phase 3)
- Repository layer (Phase 3)
- Embedding generation or vector store (Phase 4)
- Gemini API integration (Phase 5)
- Frontend components (Phase 6+)
