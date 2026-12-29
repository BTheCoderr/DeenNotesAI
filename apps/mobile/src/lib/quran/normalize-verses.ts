import { normalizeQuranTranslation, plainQuranText } from "@shared/ayah-tafsir";

import type { ChapterVersesResponse, VerseDto, VerseTranslationDto } from "../../api/types";

function cleanTranslation(row: VerseTranslationDto): VerseTranslationDto {
  const normalized = normalizeQuranTranslation(row.text);
  if (normalized) {
    return { ...row, text: normalized.text, footnotes: normalized.footnotes };
  }
  const stripped = typeof row.text === "string" ? row.text.replace(/<[^>]+>/g, "").trim() : "";
  return { ...row, text: stripped };
}

/** Clean cached or live translations without touching Arabic or diacritics. */
export function normalizeVerseTranslations(verse: VerseDto): VerseDto {
  return {
    ...verse,
    translations: Array.isArray(verse.translations) ? verse.translations.map(cleanTranslation) : [],
    tafsirs: verse.tafsirs?.map((row) => {
      const text = typeof row.text === "string" ? plainQuranText(row.text) : null;
      return text ? { ...row, text } : { ...row, text: typeof row.text === "string" ? row.text.replace(/<[^>]+>/g, "").trim() : "" };
    }),
  };
}

export function normalizeChapterVerses(payload: ChapterVersesResponse): ChapterVersesResponse {
  return {
    ...payload,
    verses: payload.verses.map(normalizeVerseTranslations),
  };
}

export function readableTranslationText(raw: string | null | undefined): string {
  return plainQuranText(raw ?? "") ?? "";
}
