# Phase 7 — Implementation Notes

## Coverage Infrastructure

### `@vitest/coverage-v8` version pinning
The coverage provider version must exactly match the vitest version. The project
uses `vitest@2.1.9`, so `@vitest/coverage-v8@2.1.9` is required. Installing any
other version (e.g. `4.1.8`) causes a runtime error:
`SyntaxError: The requested module 'vitest/node' does not provide an export named 'BaseCoverageProvider'`

### Type-only file exclusions
`v8` coverage instruments executable code. TypeScript interface files
(`*.schema.ts`, `src/ingestion/types/**`, `src/repositories/types.ts`) emit no
JavaScript and show as 0% in coverage reports — a false negative. Added to
`coverage.exclude` in `vitest.config.ts`.

## Vitest Patterns

### Hoisted mocks
Any variable referenced inside a `vi.mock()` factory must be created with
`vi.hoisted(() => vi.fn())` because `vi.mock()` is hoisted before imports
at transform time. Using a regular `const` causes a `ReferenceError`.

```typescript
const mockFn = vi.hoisted(() => vi.fn());
vi.mock('@/some/module', () => ({ doThing: mockFn }));
import { handler } from '@/app/route';
```

### Production env testing in logger
To test the `isProduction()` branch in `lib/logger.ts`, use `vi.stubEnv` +
`resetEnvCache()` from `@/config/env`:
```typescript
vi.stubEnv('NODE_ENV', 'production');
resetEnvCache();
// ... test ...
vi.unstubAllEnvs();
resetEnvCache();
```

### Cache singleton pollution
Module-level `InMemoryCache` singletons in route handlers persist across test
files. Mock `@/services/ai/cache` as a no-op (`get: () => null`) in tests that
need isolation:
```typescript
vi.mock('@/services/ai/cache', () => ({
  InMemoryCache: vi.fn().mockImplementation(() => ({
    get: vi.fn().mockReturnValue(null),
    set: vi.fn(),
  })),
}));
```

## Test Design Choices

### Integration tests: real service, mock DB
`recommendation-flow.integration.test.ts` uses real `RecommendationService` and
all 5 stages. The repositories are mocked (in-memory spy functions). This catches
regressions in stage wiring without needing a real database.

### E2E test: mock repos, run real pipeline via HTTP handler
`recommendation-e2e.test.ts` mocks at the repository layer, the rate limiter,
and the logger — but calls the actual `POST` handler exported from the route. The
real pipeline executes end-to-end. This catches regressions in how the route
handler wires together the service, validates input, and formats errors.

### Load test: mocked infrastructure
The load test fires 100 concurrent requests. All infrastructure is mocked so
latency reflects the application logic cost only. P95 < 1000ms is a soft
ceiling that would be easily exceeded if the pipeline had a blocking synchronous
computation or an unbounded loop.

## Coverage Gaps Fixed

| File | Before | Fix |
|------|--------|-----|
| `ingestion/validators/dataset.validator.ts` | Missing `validateWithSchema()` + `completenessScore()` edge cases | Added 6 tests in `validators.test.ts` |
| `lib/logger.ts` | Missing `ConsoleTransport` switch branches + debug suppression | Added `ConsoleTransport` spy tests + `stubEnv` production test in `logger.test.ts` |
| `database/migrations/runner.ts` | Missing `status()` + rollback error path | Added 4 tests in `migration-runner.test.ts` |
