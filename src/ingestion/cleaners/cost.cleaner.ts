/**
 * Cost cleaner — parses the `approx_cost(for two people)` field.
 *
 * Known formats:
 *   "800"        → single value  → cost_for_two: 800, cost_min/max: 800
 *   "1,200"      → thousands sep → cost_for_two: 1200, cost_min/max: 1200
 *   "300, 600"   → range (space) → cost_for_two: null, cost_min: 300, cost_max: 600
 *   "500-1000"   → range (dash)  → cost_for_two: null, cost_min: 500, cost_max: 1000
 *   ""  / null   → all null
 */

export interface ParsedCost {
  cost_for_two: number | null;
  cost_min: number | null;
  cost_max: number | null;
}

/** Removes thousands separators ("1,200" → "1200"). */
function stripThousandsSep(s: string): string {
  return s.replace(/,/g, '');
}

function toInt(s: string): number | null {
  const n = parseInt(stripThousandsSep(s.trim()), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Parses cost string. Returns all-null when the value is absent/unparseable.
 */
export function parseCost(raw: string | null | undefined): ParsedCost {
  const empty: ParsedCost = { cost_for_two: null, cost_min: null, cost_max: null };

  if (raw == null || raw.trim() === '') return empty;

  const s = raw.trim();

  // Range with dash: "500-1000" or "500 - 1000"
  const dashRange = s.match(/^([\d,]+)\s*[-–]\s*([\d,]+)$/);
  if (dashRange) {
    const min = toInt(dashRange[1]);
    const max = toInt(dashRange[2]);
    if (min !== null && max !== null) {
      return {
        cost_for_two: null,
        cost_min: Math.min(min, max),
        cost_max: Math.max(min, max),
      };
    }
  }

  // Range with ", " separator (MUST have space after comma): "300, 600"
  // Plain thousands ("1,200") has NO space after the comma.
  const commaRange = s.match(/^([\d,]+),\s+([\d,]+)$/);
  if (commaRange) {
    const min = toInt(commaRange[1]);
    const max = toInt(commaRange[2]);
    if (min !== null && max !== null) {
      return {
        cost_for_two: null,
        cost_min: Math.min(min, max),
        cost_max: Math.max(min, max),
      };
    }
  }

  // Single value (handles thousands separators like "1,200")
  const single = toInt(s);
  if (single !== null) {
    return { cost_for_two: single, cost_min: single, cost_max: single };
  }

  return empty;
}
