import { shareableAyah } from "@shared/ayah-share";

import { apiUrl } from "../apiBase";
import { readMobileQuranPrefs } from "../mobile-quran-prefs";
import type { ShareAyah } from "./share-text";

/** Only an ayah and translation just checked against the Quran source can go on a card. Throws when that cannot be done. */
export async function fetchShareAyah(chapter: number, verse: number): Promise<ShareAyah> {
  const { translationId } = await readMobileQuranPrefs();
  const response = await fetch(apiUrl(`/api/quran/verse/${encodeURIComponent(`${chapter}:${verse}`)}?translations=${translationId ?? 20}`));
  const card = response.ok ? shareableAyah(chapter, verse, await response.json()) : null;
  if (!card) throw new Error("unavailable");
  return card;
}
