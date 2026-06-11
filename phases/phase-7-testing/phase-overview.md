# Phase 7 — Testing & Quality Assurance

## Goal

Establish a comprehensive, automated testing foundation that enforces quality gates
across unit, integration, end-to-end, and load dimensions.

## Scope

| Category        | What was built                                                   |
|-----------------|------------------------------------------------------------------|
| Infrastructure  | `@vitest/coverage-v8@2.1.9`, `lcov` reporter, threshold config  |
| Fixtures        | `locations.fixture.ts`, `restaurants.fixture.ts`                |
| Mocks           | `gemini.mock.ts`, `database.mock.ts`                            |
| Integration     | `recommendation-flow`, `cache-layer`, `api-health`              |
| E2E             | Full POST → Pipeline → Response (real service, mocked DB edge)  |
| Load            | 100 concurrent users, P50/P95/error-rate assertions              |
| Coverage gaps   | `dataset.validator`, `lib/logger`, `migration runner`           |
| Config          | `vitest.config.ts`, `vitest.e2e.config.ts`, `vitest.load.config.ts` |
| Scripts         | `test:e2e`, `test:load` added to `package.json`                 |

## Test Pyramid

```
                  [E2E]       — 1 file, 12 tests
               [Integration]  — 3 files, 35 tests
          [Unit + Middleware]  — 35+ files, 440 tests
```

## Coverage Thresholds (enforced)

| Metric    | Threshold | Achieved |
|-----------|-----------|----------|
| Statements | 80%      | 98.16%   |
| Branches   | 80%      | 92.14%   |
| Functions  | 80%      | 98.66%   |
| Lines      | 80%      | 98.16%   |

## npm Scripts

| Script          | What it runs                                         |
|-----------------|------------------------------------------------------|
| `test`          | All unit + integration tests (e2e/load excluded)     |
| `test:coverage` | Same + coverage report + threshold enforcement       |
| `test:e2e`      | E2E tests via `vitest.e2e.config.ts`                |
| `test:load`     | Load tests via `vitest.load.config.ts`              |
| `test:watch`    | Interactive watch mode                               |

## Key Decisions

- **E2E mocks repos, not the service**: the full 5-stage pipeline runs; only
  the DB edge (repositories) and infrastructure (rate limiter, logger, cache) are mocked.
- **Load test uses mock infrastructure**: latency reflects the pipeline CPU cost,
  not I/O, making assertions deterministic in CI.
- **Separate vitest config files for e2e/load**: Vitest's `exclude` in the main
  config takes precedence over path filters, so separate config files are necessary
  to run e2e/load in isolation.
- **Coverage excludes type-only files**: `*.schema.ts`, `src/ingestion/types/**`,
  `src/repositories/types.ts` contain only TypeScript interfaces with no executable
  code; v8 coverage would report them as 0% incorrectly.
