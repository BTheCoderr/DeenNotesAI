import AsyncStorage from "@react-native-async-storage/async-storage";
import { AYAH_NOTE_LIMIT, ayahNoteKey, localVerseKey, readAyahNote } from "@shared/ayah-note";
import { recordingIndex, usableDraft } from "@shared/device-library";

import { mergeGuestJourneys } from "../journeys/state";
import { editJourneys, readJourneys } from "../journeys/storage";
import { mergeGuestMeta } from "../library/meta";
import { editLibrary, readLibraryMeta } from "../library/meta-storage";
import { movePendingToAccount, readPending } from "../khutbah-pending";
import { RECAP_KEY } from "../recap/recap-storage";
import { REFLECTION_LIBRARY_KEY } from "../reflection-library";
import { scopedStorageKey } from "../owner-scope";

export type GuestCopy = { copied: number; waiting: number };

type Stored = { id: string };

async function readRows(key: string): Promise<{ rows: Stored[]; unreadable: number }> {
  const parsed: unknown = JSON.parse((await AsyncStorage.getItem(key)) ?? "[]");
  if (!Array.isArray(parsed)) throw new Error("Unreadable library");
  const rows = parsed.filter((row): row is Stored => !!row && typeof row === "object" && typeof (row as Stored).id === "string");
  return { rows, unreadable: parsed.length - rows.length };
}

/** Adds the guest rows this account does not have yet. Both lists sort themselves by date when read. */
async function addRows(from: string, to: string): Promise<GuestCopy> {
  const { rows: guest, unreadable } = await readRows(from);
  if (!guest.length) return { copied: 0, waiting: unreadable };
  const { rows: mine, unreadable: broken } = await readRows(to);
  // Writing the account's list back would drop the rows that could not be read, so nothing is written.
  if (broken) throw new Error("Unreadable library");
  const have = new Set(mine.map((row) => row.id));
  const fresh = guest.filter((row) => !have.has(row.id));
  if (fresh.length) await AsyncStorage.setItem(to, JSON.stringify([...fresh, ...mine]));
  return { copied: fresh.length, waiting: unreadable };
}

/** After a move, a row that could not be read stays where it was instead of vanishing with the rest. */
async function keepOnlyUnreadable(key: string): Promise<void> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return;
  const left = (JSON.parse(raw) as unknown[]).filter((row) => !row || typeof row !== "object" || typeof (row as Stored).id !== "string");
  if (left.length) await AsyncStorage.setItem(key, JSON.stringify(left));
  else await AsyncStorage.removeItem(key);
}

/**
 * Brings over everything kept on this phone before signing in. Plain notes are copied. Recordings move, because two
 * lists pointing at one audio file would let a delete in one break the other.
 */
export async function copyGuestLibrary(owner: string): Promise<GuestCopy> {
  const total = await copyGuestAyahNotes(owner);
  const recordings = recordingIndex(null);
  for (const [from, to] of [
    // Notes written before accounts existed sit in a third place.
    [REFLECTION_LIBRARY_KEY, scopedStorageKey(REFLECTION_LIBRARY_KEY, owner)],
    [scopedStorageKey(REFLECTION_LIBRARY_KEY, null), scopedStorageKey(REFLECTION_LIBRARY_KEY, owner)],
    [recordings, recordingIndex(owner)],
  ]) {
    try {
      const moved = await addRows(from, to);
      total.copied += moved.copied;
      total.waiting += moved.waiting;
      if (from !== scopedStorageKey(REFLECTION_LIBRARY_KEY, null)) await keepOnlyUnreadable(from);
    } catch {
      total.waiting++;
    }
  }
  await movePendingToAccount(owner).catch(() => {});
  // Folders, topics and linked ayahs come along. If this fails the notes are still there, only unfiled.
  const guest = await readLibraryMeta(null);
  if (guest.folders.length || Object.keys(guest.items).length) {
    await editLibrary(owner, (mine) => mergeGuestMeta(mine, guest)).catch(() => {});
  }
  // How Today is arranged, and the weekly recap, come along too, unless this account already has its own.
  for (const base of ["deennotes.mobile.today-dashboard.v1", RECAP_KEY]) {
    const raw = await AsyncStorage.getItem(scopedStorageKey(base, null)).catch(() => null);
    const mine = scopedStorageKey(base, owner);
    if (raw && !(await AsyncStorage.getItem(mine).catch(() => raw))) await AsyncStorage.setItem(mine, raw).catch(() => {});
  }
  const journeys = await readJourneys(null).catch(() => null);
  if (journeys && (Object.keys(journeys.mine).length || journeys.tell.length)) {
    await editJourneys(owner, (mine) => mergeGuestJourneys(mine, journeys)).catch(() => {});
  }
  return total;
}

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
export async function hasGuestLibrary(): Promise<boolean> {
  const keys = await AsyncStorage.getAllKeys();
  if (keys.some((key) => localVerseKey(null, key.replace(/:draft$/, "")) !== null)) return true;
  for (const key of [REFLECTION_LIBRARY_KEY, scopedStorageKey(REFLECTION_LIBRARY_KEY, null), recordingIndex(null)]) {
    if (await readRows(key).then(({ rows }) => rows.length > 0, () => false)) return true;
  }
  if ((await readPending(null).catch(() => [])).length) return true;
  return false;
}
