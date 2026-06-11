# Phase 1 — Project Foundation

## Overview

Phase 1 establishes the engineering foundation for the AI Restaurant Recommendation Platform. No user-facing features are implemented in this phase. The goal is a clean, production-quality scaffold that every subsequent phase can build on without structural rework.

**Phase dates:** June 2026  
**Status:** ✅ Complete

---

## Objectives

| Objective                                                        | Outcome |
| ---------------------------------------------------------------- | ------- |
| Initialise the Next.js 16 project with TypeScript strict mode    | Done    |
| Configure ESLint (TypeScript + import ordering + unused-imports) | Done    |
| Configure Prettier for consistent formatting                     | Done    |
| Create a scalable `src/` folder structure                        | Done    |
| Implement environment variable validation (Zod)                  | Done    |
| Implement centralised application config                         | Done    |
| Implement structured logging abstraction                         | Done    |
| Implement application error hierarchy                            | Done    |
| Define shared API response contracts                             | Done    |
| Implement reusable Zod validation schemas                        | Done    |
| Set up Vitest with Testing Library                               | Done    |
| Write unit tests for all foundation modules                      | Done    |
| Expose `GET /api/health` liveness endpoint                       | Done    |
| Write project README with setup instructions                     | Done    |
| Pass all quality gates (lint, type-check, test, build)           | Done    |

---

## Deliverables

### Configuration files

| File                | Purpose                                                   |
| ------------------- | --------------------------------------------------------- |
| `tsconfig.json`     | TypeScript — strict mode, ES2022 target, path aliases     |
| `eslint.config.mjs` | ESLint flat config — Next.js + TypeScript + import rules  |
| `.prettierrc.json`  | Prettier — single quotes, trailing commas, 100-char width |
| `.prettierignore`   | Prettier exclusions                                       |
| `vitest.config.ts`  | Vitest — node environment, path alias, setup file         |
| `.env.example`      | Environment variable template for all phases              |

### Source modules

| Module             | Path                        | Description                                 |
| ------------------ | --------------------------- | ------------------------------------------- |
| Environment config | `src/config/env.ts`         | Zod-validated `process.env` access          |
| App config         | `src/config/app.config.ts`  | Constants, feature flags, tuneables         |
| Logger             | `src/lib/logger.ts`         | Structured JSON logger with child() support |
| Errors             | `src/lib/errors.ts`         | AppError hierarchy with HTTP status codes   |
| API types          | `src/types/api.ts`          | SuccessResponse / ErrorResponse contracts   |
| Utilities          | `src/utils/index.ts`        | Pure string/number/array/object helpers     |
| Validations        | `src/validations/common.ts` | Reusable Zod primitives                     |

### Endpoints

| Route         | Method | Description                                      |
| ------------- | ------ | ------------------------------------------------ |
| `/api/health` | GET    | Liveness probe — returns `{ status: "healthy" }` |

### Tests

| File                                 | Tests                                        |
| ------------------------------------ | -------------------------------------------- |
| `src/tests/unit/config.test.ts`      | 12 tests — env parsing, singleton, helpers   |
| `src/tests/unit/logger.test.ts`      | 12 tests — levels, context, child logger     |
| `src/tests/unit/errors.test.ts`      | 20 tests — error classes, toJSON, guards     |
| `src/tests/unit/validations.test.ts` | 28 tests — schemas, utilities, API factories |

---

## Architecture Decisions

### Why Zod for environment validation?

Zod provides type-safe, composable schema definitions. Validating `process.env` at startup with Zod ensures any missing or malformed variable causes an immediate, descriptive crash rather than a silent `undefined` error deep in the call stack.

### Why a lazy singleton for `getEnv()`?

Lazy evaluation means tests can control `process.env` before the singleton is first accessed. A `resetEnvCache()` function allows per-test isolation without module re-loading.

### Why structured JSON logging?

Structured logs (one JSON object per line) are machine-parseable by log aggregators (Datadog, CloudWatch, Logtail). Starting with a structured format from Phase 1 means no migration work when observability is wired up in Phase 8.

### Why a `child()` method on Logger?

Request-scoped child loggers automatically carry context (e.g. `requestId`) through an entire request lifecycle without threading it through every function call. This is the pattern used by Pino, Bunyan, and other production loggers.

### Why split error codes from error classes?

The `ErrorCode` enum is importable separately so response mappers and log processors can reference codes without importing the full error class hierarchy.

---

## Success Criteria

- [x] `npm run build` exits 0
- [x] `npm run type-check` exits 0
- [x] `npm run lint` exits 0
- [x] `npm run test` exits 0 — all tests pass
- [x] `GET /api/health` returns `200 { "status": "healthy" }`
