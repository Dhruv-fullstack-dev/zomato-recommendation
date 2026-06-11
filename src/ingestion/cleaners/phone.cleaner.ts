/**
 * Phone cleaner — extracts and normalises the primary phone number.
 *
 * The dataset sometimes contains multiple numbers separated by newlines,
 * commas, or semicolons. We extract the first, normalise whitespace, and
 * return null for empty / unrecognisable values.
 */

/**
 * Normalises a raw phone string to a single, consistently-spaced number.
 * Returns null when the value is absent or unrecognisable.
 */
export function normalisePhone(raw: string | null | undefined): string | null {
  if (raw == null || raw.trim() === '') return null;

  // Split on common multi-number delimiters
  const numbers = raw
    .split(/[\n;|]/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && /[\d+]/.test(p));

  if (numbers.length === 0) return null;

  // Take the first number and normalise internal whitespace
  const primary = numbers[0].replace(/\s+/g, ' ').trim();

  // Reject obviously invalid entries
  if (primary.length < 5) return null;

  return primary;
}
