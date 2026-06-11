/**
 * Location cleaner — normalises neighbourhood names.
 *
 * Rules (per spec):
 * - Trim surrounding whitespace
 * - Collapse internal whitespace sequences
 * - Lowercase
 *
 * The normalised value is stored in `location`; the display-ready variant
 * can be derived in future phases via title-case at render time.
 */

/**
 * Common location aliases — maps messy variants to a canonical form.
 * Keys are already lowercase and trimmed.
 */
const LOCATION_ALIASES: Record<string, string> = {
  'btm layout': 'btm layout',
  'btm 1st stage': 'btm layout',
  'btm 2nd stage': 'btm layout',
  indiranagar: 'indiranagar',
  'indira nagar': 'indiranagar',
  'jp nagar': 'jp nagar',
  'j p nagar': 'jp nagar',
  koramangala: 'koramangala',
  'k.r puram': 'kr puram',
  'kr puram': 'kr puram',
  'hsr layout': 'hsr layout',
  hsr: 'hsr layout',
  'mg road': 'mg road',
  'm g road': 'mg road',
};

/**
 * Normalises a location string: trim → collapse whitespace → lowercase
 * → alias resolution.
 */
export function normaliseLocation(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ').toLowerCase();
  return LOCATION_ALIASES[trimmed] ?? trimmed;
}

/**
 * Returns a canonical deduplication key for a location string.
 * Equivalent to normaliseLocation but makes intent explicit.
 */
export function locationKey(raw: string): string {
  return normaliseLocation(raw);
}
