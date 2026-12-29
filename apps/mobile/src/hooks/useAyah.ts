import { useEffect, useMemo, useState } from "react";

import { useChapterVerses } from "../api/hooks/useChapterVerses";
import type { ChapterVersesResponse, VerseDto } from "../api/types";
import type { AyahContent } from "../design-system/Quran";
import { readCachedChapterVerses } from "../lib/quran-offline-cache";
import { readableTranslationText } from "../lib/quran/normalize-verses";

/** Verse text exactly as the source sent it, with the translation's own name. */
export function ayahContent(chapter: number, verse: VerseDto): AyahContent {
  const translation = verse.translations[0];
  return {
    verseKey: `${chapter}:${verse.verseNumber}`,
    arabic: verse.textUthmani,
    translation: readableTranslationText(translation?.text),
    source: translation?.resourceName?.trim() || "Translation",
    transliteration: verse.textImlaei ?? undefined,
  };
}

/** One ayah, from the network or from the copy saved on this phone. Never filled in when both are missing. */
export function useAyah(chapter: number | null, ayah: number | null) {
  const query = useChapterVerses(chapter);
  const [saved, setSaved] = useState<{ chapter: number; payload: ChapterVersesResponse | null } | null>(null);

  useEffect(() => {
    if (chapter == null) return;
    let alive = true;
    void readCachedChapterVerses(chapter).then((payload) => {
      if (alive) setSaved({ chapter, payload });
    });
    return () => {
      alive = false;
    };
  }, [chapter]);

  const savedPayload = saved && saved.chapter === chapter ? saved.payload : null;
  const verses = query.data?.verses ?? savedPayload?.verses;
  const verse = useMemo(() => verses?.find((row) => row.verseNumber === ayah) ?? null, [verses, ayah]);
  const content = useMemo(() => (verse && chapter != null ? ayahContent(chapter, verse) : null), [chapter, verse]);
  const missing = !verse && query.isError && saved?.chapter === chapter;
  return { verse, content, missing, retry: () => void query.refetch() };
}
