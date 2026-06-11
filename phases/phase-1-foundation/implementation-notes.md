# Phase 1 — Implementation Notes

Technical decisions, constraints, and observations recorded during implementation for future reference.

---

## Environment

- **Node.js:** v20.5.1 (via nvm — project requires >=20.9.0 per Next.js 16)
- **npm:** 9.8.0
- **Next.js:** 16.2.7
- **TypeScript:** 5.x
- **Zod:** 4.4.3

> **Note:** The system Node version is 18.19.0. Always activate v20 via `nvm use 20.5.1`
> before running project commands. Add a `.nvmrc` file in a future cleanup pass.

---

## Dependency Notes

### Zod 4

Zod 4 (installed as `^4.4.3`) is the stable major release as of mid-2025. All schemas use
the standard `z.string()`, `z.number()`, `z.object()`, `.parse()`, `.safeParse()` API that is
compatible with both v3 and v4. Error issue arrays are accessed via `.issues`.

### ESLint 9 Flat Config

The project uses ESLint 9's flat config format (`eslint.config.mjs` with `defineConfig`).
All plugins used were verified to support flat config:

- `eslint-config-next` v16 — exports flat config arrays
- `@typescript-eslint/eslint-plugin` v8 — has `flat/*` configs
- `eslint-plugin-import` v2.32 — exports `flatConfigs` object
- `eslint-plugin-unused-imports` v4 — flat config compatible
- `eslint-config-prettier` v10 — flat config compatible object

### @typescript-eslint and Next.js parser conflict

`eslint-config-next/typescript` already configures the TypeScript parser. We therefore do NOT
add a separate `@typescript-eslint` flat config block (which would re-configure the parser and
potentially conflict). Custom TypeScript rules are added as a plain rules object on top of the
Next.js base.

### eslint-plugin-prettier

`eslint-plugin-prettier` was installed but is intentionally **not used** in the ESLint config.
Running Prettier as an ESLint rule degrades linting performance significantly. Instead:

- `eslint-config-prettier` disables all ESLint formatting rules that conflict with Prettier
- Prettier is run as a separate script (`npm run format` / `npm run format:check`)

This is the recommended pattern per the Prettier documentation.

---

## TypeScript Configuration Changes from Default

| Setting                            | Default  | Changed to               | Reason                                         |
| ---------------------------------- | -------- | ------------------------ | ---------------------------------------------- |
| `target`                           | `ES2017` | `ES2022`                 | Modern JS features (at, structuredClone, etc.) |
| `noImplicitReturns`                | unset    | `true`                   | Force explicit returns in all code paths       |
| `noFallthroughCasesInSwitch`       | unset    | `true`                   | Prevent accidental switch fall-through         |
| `forceConsistentCasingInFileNames` | unset    | `true`                   | Prevent case-sensitivity bugs                  |
| `include`                          | —        | Added `vitest.config.ts` | Type-check the Vitest config                   |

---

## Logger Design Choices

The `Logger` class uses constructor injection of a `LogTransport` rather than a module-level
function reference. This makes tests clean — inject a spy transport, assert on collected
`LogEntry` objects, never touch `console` in tests.

The `child()` method returns a new `Logger` with a wrapped transport that merges base context.
The parent logger is unaffected by the child's calls. This is immutable/functional in spirit.

---

## Error Class Design Choices

`AppError` uses `Object.setPrototypeOf(this, new.target.prototype)` to restore the prototype
chain after extending the built-in `Error`. This is required in TypeScript when targeting
ES5/ES2015 — even in ES2022 mode it is good practice to include it for compatibility.

`isOperational` distinguishes errors the app caused intentionally (validation, not-found) from
unexpected programmer errors (`InternalError`, `ConfigurationError`). Process managers can use
this to decide whether to restart the process.

---

## Testing Notes

### Zod 4 `.safeParse()` behaviour

Zod 4 `.safeParse()` returns `{ success: false, error: ZodError }` on failure. The error's
`.issues` array is used to format the human-readable message in `parseEnv()`. Tests confirm
the error message starts with "Invalid environment variables:".

### `getEnv()` singleton isolation

Each test that calls `getEnv()` must call `resetEnvCache()` in `afterEach` to prevent state
leakage between tests. This is documented via the `afterEach` hook in `config.test.ts`.

### Logger production suppression test

The test for debug-suppression-in-production exists as a structural verification. Since the
`isProduction()` function reads from the singleton env (which returns `test` in Vitest), the
production path is not exercised via `vi.doMock`. The test is written to document intent;
a future test using `vi.mock` with full module re-import can exercise it completely.

---

## What Phase 2 Needs From Phase 1

| Dependency                      | Provider                    |
| ------------------------------- | --------------------------- |
| `getEnv().DATABASE_URL`         | `src/config/env.ts`         |
| `logger` singleton              | `src/lib/logger.ts`         |
| `ConfigurationError`            | `src/lib/errors.ts`         |
| `normaliseString`, `unique`     | `src/utils/index.ts`        |
| `nonEmptyString`, `positiveInt` | `src/validations/common.ts` |
