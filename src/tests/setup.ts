/**
 * Global test setup file.
 *
 * Executed once before every test file. Imports jest-dom matchers so they
 * are available in all tests (even before component tests are added).
 * The `vitest.config.ts` `globals: true` option means `expect`, `it`, `describe`,
 * etc. are available without explicit imports.
 */
import { webcrypto } from 'crypto';

import '@testing-library/jest-dom';

// Vitest's node environment does not always expose globalThis.crypto.
// Node 20 ships webcrypto — expose it so code using crypto.randomUUID() works.
if (!globalThis.crypto) {
  // @ts-expect-error polyfill for vitest node environment
  globalThis.crypto = webcrypto;
}
