/**
 * Cuisine cleaner — splits and normalises the cuisine string.
 *
 * Input:  "North Indian, Mughlai, Chinese"
 * Output: ["north indian", "mughlai", "chinese"]
 *
 * Rules:
 * - Split on comma
 * - Trim each element
 * - Lowercase for consistent storage / matching
 * - Remove empty results
 * - Deduplicate
 */

/**
 * Parses a comma-separated cuisine string into a sorted, deduplicated
 * lowercase array.
 */
export function parseCuisines(raw: string | null | undefined): string[] {
  if (raw == null || raw.trim() === '') return [];

  const items = raw
    .split(',')
    .map((c) => c.trim().toLowerCase())
    .filter((c) => c.length > 0);

  // Deduplicate while preserving order
  return [...new Set(items)];
}

/**
 * Returns true if `needle` is present in the normalised cuisines array,
 * using case-insensitive matching.
 */
export function hasCuisine(cuisines: string[], needle: string): boolean {
  const normalised = needle.trim().toLowerCase();
  return cuisines.some((c) => c === normalised);
}
