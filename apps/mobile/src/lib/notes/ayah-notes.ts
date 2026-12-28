import { ayahNoteKey, encodeAyahNote, localVerseKey, readAyahNote } from "@shared/ayah-note";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { markTodayRhythm } from "../today-rhythm-storage";

export type AyahNote = { chapter: number; verse: number; body: string; updatedAt: number };

function updatedAt(raw: string): number {
  const value = (JSON.parse(raw) as { updatedAt?: unknown }).updatedAt;
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : 0;
}

/** Every readable ayah note this person has on the phone, newest first. Damaged rows are left alone. */
export async function listAyahNotes(owner: string | null): Promise<AyahNote[]> {
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => localVerseKey(owner, key));
  const rows: AyahNote[] = [];
  for (let i = 0; i < keys.length; i += 50) {
    for (const [key, raw] of await AsyncStorage.multiGet(keys.slice(i, i + 50))) {
      const at = localVerseKey(owner, key);
      if (!at || raw == null) continue;
      try {
        rows.push({ ...at, body: readAyahNote(raw), updatedAt: updatedAt(raw) });
      } catch {
        /* unreadable note: the ayah sheet offers a reset, nothing is changed here */
      }
    }
  }
  return rows.sort((a, b) => b.updatedAt - a.updatedAt || a.chapter - b.chapter || a.verse - b.verse);
}

export async function getAyahNote(owner: string | null, chapter: number, verse: number): Promise<AyahNote | null> {
  const raw = await AsyncStorage.getItem(ayahNoteKey(owner, chapter, verse));
  if (raw === null) return null;
  return { chapter, verse, body: readAyahNote(raw), updatedAt: updatedAt(raw) };
}

export async function saveAyahNote(owner: string | null, chapter: number, verse: number, body: string): Promise<void> {
  await AsyncStorage.setItem(ayahNoteKey(owner, chapter, verse), encodeAyahNote(body));
  void markTodayRhythm("reflection");
}

/** Removes the note and returns a function that puts it back exactly as it was. */
export async function deleteAyahNote(owner: string | null, chapter: number, verse: number): Promise<() => Promise<void>> {
  const key = ayahNoteKey(owner, chapter, verse);
  const raw = await AsyncStorage.getItem(key);
  await AsyncStorage.multiRemove([key, `${key}:draft`]);
  return async () => {
    if (raw !== null && (await AsyncStorage.getItem(key)) === null) await AsyncStorage.setItem(key, raw);
  };
}
