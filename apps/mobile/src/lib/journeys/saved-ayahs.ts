import AsyncStorage from "@react-native-async-storage/async-storage";

import { fetchChapterVerses } from "../../api/quran";
import type { AyahContent } from "../../design-system/Quran";
import { readMobileQuranPrefs } from "../mobile-quran-prefs";
import { splitVerse } from "../library/verse-links";
import { normalizeChapterVerses } from "../quran/normalize-verses";
import type { Journey } from "./registry";

/** The journey's ayahs exactly as the Quran source sent them, so a day still opens without a connection. */
const KEY = "deennotes.mobile.journey-ayahs.v1";
type Saved = { translationId: number; ayahs: Record<string, AyahContent> };

const translationNow = async () => (await readMobileQuranPrefs()).translationId ?? 20;

export async function savedAyah(verse: string): Promise<AyahContent | null> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "null") as Saved | null;
    const row = saved?.translationId === (await translationNow()) ? saved.ayahs?.[verse] : undefined;
    return row && row.verseKey === verse && typeof row.arabic === "string" && row.arabic && typeof row.translation === "string" ? row : null;
  } catch {
    return null;
  }
}

/** Best effort. A day that did not save simply needs a connection. */
export async function saveJourneyAyahs(journey: Journey, content: (chapter: number, verse: ReturnType<typeof normalizeChapterVerses>["verses"][number]) => AyahContent): Promise<void> {
  try {
    const translationId = await translationNow();
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "null") as Saved | null;
    const ayahs = saved?.translationId === translationId ? { ...saved.ayahs } : {};
    for (const { verse: key } of journey.days) {
      if (!key || ayahs[key]) continue;
      const at = splitVerse(key);
      const chapter = await fetchChapterVerses(at.chapter, translationId).catch(() => null);
      const verse = chapter ? normalizeChapterVerses(chapter).verses.find((row) => row.verseNumber === at.verse) : undefined;
      if (verse) ayahs[key] = content(at.chapter, verse);
    }
    await AsyncStorage.setItem(KEY, JSON.stringify({ translationId, ayahs } satisfies Saved));
  } catch {
    /* The network copy still works. */
  }
}
