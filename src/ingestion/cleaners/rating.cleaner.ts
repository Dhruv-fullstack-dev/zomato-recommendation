/**
 * Rating cleaner — parses the raw `rate` string into a float or null.
 *
 * Known formats in the dataset:
 *   "4.1/5"    → 4.1
 *   "3.8 /5"   → 3.8   (trailing space before slash)
 *   "4.0"      → 4.0   (rare — no denominator)
 *   "NEW"      → null  (not yet rated)
 *   "Too Far To Rate" → null
 *   "-"        → null
 *   ""  / null → null
 */

/** Sentinel strings that indicate a restaurant has no rating. */
const NO_RATING_SENTINELS = new Set(['new', 'too far to rate', '-', 'n/a', 'na']);

/**
 * Parses a raw rating string to a float in [1.0, 5.0], or null when the
 * rating is unavailable.
 */
export function parseRating(raw: string | null | undefined): number | null {
  if (raw == null || raw.trim() === '') return null;

  const cleaned = raw.trim().toLowerCase();

  if (NO_RATING_SENTINELS.has(cleaned)) return null;

  // "4.1/5" or "3.8 /5"
  const slashMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*\/\s*5$/);
  if (slashMatch) {
    const value = parseFloat(slashMatch[1]);
    return validateRating(value);
  }

  // Plain float / integer
  const value = parseFloat(cleaned);
  return validateRating(value);
}

function validateRating(value: number): number | null {
  if (!Number.isFinite(value)) return null;
  if (value < 0 || value > 5) return null;
  return Math.round(value * 10) / 10; // round to 1 d.p.
}
