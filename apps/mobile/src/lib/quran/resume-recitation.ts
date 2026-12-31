import { CHAPTER_VERSE_COUNTS } from "@shared/chapter-verse-counts";

import type { LastRecitationPersisted } from "./last-recitation-storage";

/** An ayah stopped in its last moment starts again, because there is nothing left of it to hear. */
const ALMOST_DONE_MS = 1_200;

/** Where to pick up inside an ayah. Only for the same ayah in the same voice, otherwise from its beginning. */
export function resumePositionMs(last: LastRecitationPersisted | null, want: { surahId: number; ayah: number; reciterId: string }): number {
  if (!last || last.surahId !== want.surahId || last.ayah !== want.ayah || last.reciterId !== want.reciterId) return 0;
  const at = last.positionMillis;
  if (!Number.isFinite(at) || at <= 0) return 0;
  return last.durationMillis && at >= last.durationMillis - ALMOST_DONE_MS ? 0 : at;
}

/** The saved listening place, or null when it does not name a real ayah. */
export function keepListening(last: LastRecitationPersisted | null): { surahId: number; ayah: number; verseCount: number } | null {
  const verseCount = last ? CHAPTER_VERSE_COUNTS[last.surahId - 1] : undefined;
  if (!last || !verseCount || !Number.isInteger(last.ayah) || last.ayah < 1 || last.ayah > verseCount) return null;
  return { surahId: last.surahId, ayah: last.ayah, verseCount };
}
