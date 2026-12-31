/** Space above the ayah, in points, when a saved place opens. */
const GAP = 8;
const CLOSE_ENOUGH = 3;
const HOLD = 3;
const MAX_ATTEMPTS = 60;
const MAX_LOOKS = 400;

export type PlaceStep = { done: boolean; settled: number; /** Where to scroll next. Null when there is nothing to correct. */ offset: number | null };

/**
 * One look at a saved place while the list is still measuring itself.
 * `rowTop` is how far the ayah sits below the top of the list, or null while it is not drawn yet.
 */
export function placeStep(input: { rowTop: number | null; offset: number; settled: number; attempts: number }): PlaceStep {
  const { rowTop, offset, settled, attempts } = input;
  if (attempts > MAX_ATTEMPTS) return { done: true, settled, offset: null };
  if (rowTop === null) return { done: false, settled: 0, offset: null };
  const off = rowTop - GAP;
  const wanted = Math.max(0, offset + off);
  if (Math.abs(off) <= CLOSE_ENOUGH) return { done: settled + 1 >= HOLD, settled: settled + 1, offset: null };
  // The last ayahs cannot reach the top. Asking again is harmless, and the attempt limit ends it.
  return { done: false, settled: 0, offset: wanted };
}

export type Looking = { attempts: number; looks: number; from: number };

/**
 * Counts one more look. A far ayah in a long surah takes many steps to reach, so while the list is still
 * travelling the attempts start over. Only standing still uses them up, and `looks` ends it whatever happens.
 */
export function nextLook(prev: Looking, offset: number): Looking {
  const looks = prev.looks + 1;
  if (looks > MAX_LOOKS) return { attempts: MAX_ATTEMPTS + 1, looks, from: offset };
  return { attempts: Math.abs(offset - prev.from) > CLOSE_ENOUGH ? 1 : prev.attempts + 1, looks, from: offset };
}
