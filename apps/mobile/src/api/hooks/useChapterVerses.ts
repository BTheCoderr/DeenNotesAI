import { useQuery } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { readOfflineReadingPreferences } from "../../lib/offline-reading-prefs-storage";
import { DEFAULT_TRANSLATION_ID, readMobileQuranPrefs } from "../../lib/mobile-quran-prefs";
import { cacheChapterVersesResponse } from "../../lib/quran-offline-cache";
import { normalizeChapterVerses } from "../../lib/quran/normalize-verses";
import { fetchChapterVerses } from "../quran";

export const chapterVersesQueryKey = (chapterId: number, translationId: number) =>
  ["quran", "chapter", chapterId, "verses", translationId] as const;

export function useChapterVerses(chapterId: number | null) {
  const [translationId, setTranslationId] = useState<number | null>(null);
  const chapterReady = typeof chapterId === "number" && chapterId >= 1 && chapterId <= 114;

  useFocusEffect(
    useCallback(() => {
      void readMobileQuranPrefs().then((prefs) => {
        setTranslationId(prefs.translationId ?? DEFAULT_TRANSLATION_ID);
      });
    }, []),
  );

  return useQuery({
    queryKey:
      chapterReady && translationId
        ? chapterVersesQueryKey(chapterId, translationId)
        : ["quran", "chapter", "none", "verses"],
    queryFn: async () => {
      const id = translationId ?? DEFAULT_TRANSLATION_ID;
      const data = normalizeChapterVerses(await fetchChapterVerses(chapterId as number, id));
      try {
        const off = await readOfflineReadingPreferences();
        if (off.cacheEnabled) {
          void cacheChapterVersesResponse(chapterId as number, data, off.maxCachedSurahs).catch(() => {});
        }
      } catch {
        /* cache is best-effort */
      }
      return data;
    },
    staleTime: 1_800_000,
    enabled: chapterReady && translationId != null,
  });
}
