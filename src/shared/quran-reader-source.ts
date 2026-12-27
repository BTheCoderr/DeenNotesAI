import { CHAPTER_VERSE_COUNTS, maxVerseForChapter } from "./chapter-verse-counts";

export function readerSource(meta: unknown) {
  if (!meta || typeof meta !== "object") return false;
  const source = meta as Record<string, unknown>;
  return source.offlineReflectionDataset === false &&
    (source.servingMode === "live" || source.servingMode === "public_http");
}

export function validDirectory(chapters: unknown) {
  return Array.isArray(chapters) && chapters.length === CHAPTER_VERSE_COUNTS.length &&
    chapters.every((row, i) => row?.id === i + 1 && row.versesCount === CHAPTER_VERSE_COUNTS[i] &&
      typeof row.nameSimple === "string" && typeof row.nameArabic === "string");
}

// Older offline files lack source metadata. Check structure and the actual
// demo marker before reuse. These checks do not certify the wording.
export function validReaderChapter(id: number, verses: unknown) {
  return Number.isInteger(id) && Array.isArray(verses) && verses.length === maxVerseForChapter(id) &&
    verses.every((row, i) => row?.chapterId === id && row.verseNumber === i + 1 &&
      row.verseKey === id + ":" + (i + 1) && typeof row.textUthmani === "string" &&
      /[ء-ي]/.test(row.textUthmani) && !/مَوْك تَجْرِيبِي|\[mock/i.test(row.textUthmani) &&
      Array.isArray(row.translations) && row.translations.every((line: { text?: unknown }) =>
        typeof line?.text === "string" && !/\[mock/i.test(line.text)));
}
