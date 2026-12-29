import { CHAPTER_VERSE_COUNTS } from "@shared/chapter-verse-counts";
import type { Chapter } from "../api/types";

function hashSeed(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function stableLocalDaySeed(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Deterministic surah/ayah for a calendar day from chapter verse counts (no duplicate API logic). */
export function pickDailyAyahRef(daySeed: string, _chapters: Chapter[]): { surahId: number; ayah: number } {
  // Use the same canonical distribution before and after the network request.
  let offset = hashSeed(daySeed) % CHAPTER_VERSE_COUNTS.reduce((sum, n) => sum + n, 0);
  for (const [index, count] of CHAPTER_VERSE_COUNTS.entries()) {
    if (offset < count) return { surahId: index + 1, ayah: offset + 1 };
    offset -= count;
  }
  return { surahId: 1, ayah: 1 };
}
