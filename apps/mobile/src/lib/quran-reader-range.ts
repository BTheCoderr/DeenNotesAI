import type { QuranReadingModeId } from "../types/quran-reading";

export function resolveAyahRangeForReader(input: {
  readingMode: QuranReadingModeId | null;
  ayahStart: number | null;
  ayahEnd: number | null;
}): { start: number; end?: number } | null {
  const { readingMode, ayahStart, ayahEnd } = input;
  if (
    readingMode === "continueReading" ||
    readingMode === "fullSurah" ||
    readingMode === "fullQuran"
  ) {
    return null;
  }
  if (readingMode === "singleAyah" && ayahStart != null) {
    return { start: ayahStart, end: ayahStart };
  }
  if (readingMode === "ayahRange" && ayahStart != null) {
    if (ayahEnd != null) return { start: ayahStart, end: Math.max(ayahStart, ayahEnd) };
    return { start: ayahStart, end: ayahStart };
  }
  if (ayahStart != null && ayahEnd != null) {
    return { start: ayahStart, end: Math.max(ayahStart, ayahEnd) };
  }
  if (ayahEnd != null) return { start: 1, end: ayahEnd };
  return null;
}