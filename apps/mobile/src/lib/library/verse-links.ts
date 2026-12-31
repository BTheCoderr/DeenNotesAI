import { checkedVerseKey } from "@shared/chapter-verse-counts";

import { normalize } from "../notes/organize";
import { ayahReference, surahName } from "../quran/surah-names";

export type VerseKey = `${number}:${number}`;
export const VERSE_LINK_LIMIT = 20;

const letters = (value: string) => normalize(value).replace(/[^\p{L}]/gu, "");
const SURAHS = new Map(Array.from({ length: 114 }, (_, i) => [letters(surahName(i + 1)), i + 1]));

export function splitVerse(key: string): { chapter: number; verse: number } {
  const [chapter, verse] = key.split(":").map(Number);
  return { chapter, verse };
}

export const verseLabel = (key: string) => {
  const { chapter, verse } = splitVerse(key);
  return ayahReference(chapter, verse);
};

export const verseRoute = (key: string) => {
  const { chapter, verse } = splitVerse(key);
  return `/quran/${chapter}?ayahStart=${verse}&mode=continueReading` as const;
};

/** Only ayahs that exist, each once, in the order they were added. */
export function cleanVerses(input: unknown): VerseKey[] {
  if (!Array.isArray(input)) return [];
  const out = new Set<VerseKey>();
  for (const row of input) {
    if (typeof row !== "string" || !/^\d{1,3}:\d{1,3}$/.test(row)) continue;
    const { chapter, verse } = splitVerse(row);
    const key = checkedVerseKey(chapter, verse);
    if (key) out.add(key);
  }
  return [...out].slice(0, VERSE_LINK_LIMIT);
}

/** "18:10", "١٨:١٠", "18 10" or "Al-Kahf 10". Null when there is no such ayah. */
export function parseVerse(input: string): VerseKey | null {
  const text = normalize(input).trim();
  const numbers = /^(\d{1,3})\s*[:\s]\s*(\d{1,3})$/.exec(text);
  if (numbers) return checkedVerseKey(Number(numbers[1]), Number(numbers[2]));
  const named = /^(\D+?)\s*(\d{1,3})$/.exec(text);
  const surah = named ? SURAHS.get(letters(named[1])) : undefined;
  return named && surah ? checkedVerseKey(surah, Number(named[2])) : null;
}

/** Structured references an AI reflection carries. Anything unreadable is left out. */
export function versesFromRefs(refs: unknown): VerseKey[] {
  if (!Array.isArray(refs)) return [];
  return cleanVerses(
    refs.map((row) => {
      const o = (row ?? {}) as Record<string, unknown>;
      return `${o.chapter ?? o.surah}:${o.verse ?? o.ayah}`;
    }),
  );
}
