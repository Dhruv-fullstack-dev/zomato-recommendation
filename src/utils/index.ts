/**
 * General-purpose utility functions.
 *
 * Rules for this module:
 * - Pure functions only — no side effects, no I/O.
 * - Each function must be independently testable.
 * - No domain knowledge — utilities must be reusable across features.
 */

// ── String utilities ───────────────────────────────────────────────────────

/**
 * Normalises a string for consistent storage and lookup:
 * - Trims surrounding whitespace
 * - Collapses internal whitespace sequences to a single space
 * - Converts to lowercase
 */
export function normaliseString(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Capitalises the first letter of each word (title-case).
 * Handles hyphenated words correctly ("Banashankari" → "Banashankari").
 */
export function toTitleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(
      /(^|\s|-)(\w)/g,
      (_match, separator: string, char: string) => `${separator}${char.toUpperCase()}`,
    );
}

/**
 * Truncates a string to `maxLength` characters and appends an ellipsis when
 * truncation occurs. Preserves whole words when possible.
 */
export function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;

  const truncated = value.slice(0, maxLength - 1).replace(/\s+\S*$/, '');
  return `${truncated}…`;
}

// ── Number utilities ───────────────────────────────────────────────────────

/**
 * Clamps `value` to the closed interval [min, max].
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Rounds `value` to `decimalPlaces` decimal places.
 */
export function round(value: number, decimalPlaces = 0): number {
  const factor = 10 ** decimalPlaces;
  return Math.round(value * factor) / factor;
}

// ── Array utilities ────────────────────────────────────────────────────────

/**
 * Removes duplicate values from an array, preserving first-occurrence order.
 */
export function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

/**
 * Splits `items` into sequential chunks of `size`.
 */
export function chunk<T>(items: T[], size: number): T[][] {
  if (size <= 0) throw new RangeError('Chunk size must be greater than 0');

  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

// ── Object utilities ───────────────────────────────────────────────────────

/**
 * Returns a new object with all keys whose values are `undefined` removed.
 * Useful before serialising objects to JSON.
 */
export function omitUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

// ── Timing utilities ───────────────────────────────────────────────────────

/**
 * Returns the number of milliseconds elapsed since `startTime` (from
 * `Date.now()` or `performance.now()`).
 */
export function elapsedMs(startTime: number): number {
  return Date.now() - startTime;
}

// ── Type-guard utilities ───────────────────────────────────────────────────

/** Returns `true` if `value` is a non-null, non-array object. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Returns `true` if `value` is a non-empty string. */
export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
