import AsyncStorage from "@react-native-async-storage/async-storage";
import { AYAH_NOTE_LIMIT, ayahNoteKey, localVerseKey, readAyahNote } from "@shared/ayah-note";
import { usableDraft } from "@shared/device-library";

export type GuestCopy = { copied: number; waiting: number };

/**
 * Ayah notes written before signing in are kept apart from the account's notes, so signing in would seem to lose them.
 * This copies them across when the person asks. The originals stay, an existing note is added to and never replaced,
 * and an ayah with an unsaved draft is left alone. Running it twice changes nothing.
 */
export async function copyGuestAyahNotes(owner: string): Promise<GuestCopy> {
  let copied = 0;
  let waiting = 0;
  for (const source of await AsyncStorage.getAllKeys()) {
    const isDraft = source.endsWith(":draft");
    const guestKey = isDraft ? source.slice(0, -6) : source;
    const at = localVerseKey(null, guestKey);
    if (!at) continue;
    const key = ayahNoteKey(owner, at.chapter, at.verse);
    try {
      const saved = await AsyncStorage.getItem(key);
      const current = readAyahNote(saved);
      const accountDraft = await AsyncStorage.getItem(`${key}:draft`);
      if (isDraft) {
        const original = readAyahNote(await AsyncStorage.getItem(guestKey));
        const body = usableDraft(await AsyncStorage.getItem(source), original);
        // A draft of an already saved guest note only fits if the account holds the same saved words.
        if (body === undefined || accountDraft !== null || current !== original) continue;
        await AsyncStorage.setItem(`${key}:draft`, JSON.stringify({ original, body }));
        copied++;
        continue;
      }
      const raw = await AsyncStorage.getItem(source);
      const words = readAyahNote(raw);
      if (!words || current === words || current.endsWith(`\n\n${words}`)) continue;
      const body = current ? `${current}\n\n${words}` : words;
      if (body.length > AYAH_NOTE_LIMIT || usableDraft(accountDraft, current) !== undefined) {
        waiting++;
        continue;
      }
      const written = Number(JSON.parse(raw ?? "{}").updatedAt);
      const updatedAt = !current && Number.isSafeInteger(written) && written > 0 ? written : Date.now();
      await AsyncStorage.setItem(key, JSON.stringify({ version: 1, body, updatedAt }));
      copied++;
    } catch {
      waiting++;
    }
  }
  return { copied, waiting };
}

/** Whether there is anything from before signing in worth offering to copy. */
export async function hasGuestAyahNotes(): Promise<boolean> {
  return (await AsyncStorage.getAllKeys()).some((key) => localVerseKey(null, key.replace(/:draft$/, "")) !== null);
}
