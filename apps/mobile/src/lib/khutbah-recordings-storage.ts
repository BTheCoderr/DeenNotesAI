import { markerNotes, recordingMarkers } from "@shared/khutbah-session";
import { recordingIndex, remainingRecordings } from "@shared/device-library";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { Alert } from "react-native";

import type { KhutbahRecordingMeta } from "../contracts/khutbah-recording";
import { supabase } from "./supabase";

async function activeIndex(expected?: string | null) {
  const result = await supabase?.auth.getSession();
  if (result?.error) throw new Error("Session unavailable");
  const owner = result?.data.session?.user.id ?? null;
  if (expected !== undefined && expected !== owner) throw new Error("Session changed");
  return recordingIndex(owner);
}

export const RECORDING_NOTE_LIMIT = 6000;
export const RECORDINGS_KEY = "deennotes.mobile.khutbahRecordings.v1";

export function recordingsDir(): string {
  const base = FileSystem.documentDirectory;
  if (!base) throw new Error("documentDirectory unavailable");
  return `${base}khutbah_recordings`;
}

export function permanentRecordingUri(recordingId: string): string {
  return `${recordingsDir()}/${recordingId}.m4a`;
}

export async function ensureRecordingsDir(): Promise<void> {
  const dir = recordingsDir();
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
}

function sortByCreatedDesc(a: KhutbahRecordingMeta, b: KhutbahRecordingMeta): number {
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

async function readRawList(index: string, strict = false): Promise<KhutbahRecordingMeta[]> {
  try {
    const raw = await AsyncStorage.getItem(index);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) throw new Error("Invalid recording library");
    const out: KhutbahRecordingMeta[] = [];
    for (const row of parsed) {
      if (!row || typeof row !== "object") continue;
      const o = row as Partial<KhutbahRecordingMeta>;
      if (
        typeof o.id === "string" && /^kb_[a-z0-9]+_[a-z0-9]+$/.test(o.id) &&
        typeof o.fileUri === "string" &&
        typeof o.durationMillis === "number" &&
        typeof o.createdAt === "string" &&
        o.schemaVersion === 1
      ) {
        const markersMs = recordingMarkers(o.markersMs, o.durationMillis);
        out.push({
          schemaVersion: 1,
          id: o.id,
          fileUri: permanentRecordingUri(o.id),
          markersMs,
          markerNotes: markerNotes(o.markerNotes, markersMs),
          durationMillis: Math.max(0, Math.floor(o.durationMillis)),
          createdAt: o.createdAt,
          title: typeof o.title === "string" ? o.title : undefined,
          note: typeof o.note === "string" && o.note.trim() ? o.note.slice(0, RECORDING_NOTE_LIMIT) : undefined,
          linkedReflectionId:
            o.linkedReflectionId === null || o.linkedReflectionId === undefined
              ? o.linkedReflectionId
              : typeof o.linkedReflectionId === "string"
                ? o.linkedReflectionId
                : undefined,
          source: "record_khutbah_session",
        });
      }
    }
    if (strict && out.length !== parsed.length) throw new Error("Incomplete recording library");
    return out.sort(sortByCreatedDesc);
  } catch (error) {
    if (strict) throw error;
    return [];
  }
}

/**
 * What a change starts from. One row this version cannot read must not stop every later save, rename or delete, so the
 * list as it was is set aside first and the readable rows carry on. Nothing is dropped without that copy.
 */
async function readForChange(index: string): Promise<KhutbahRecordingMeta[]> {
  const raw = await AsyncStorage.getItem(index);
  if (!raw) return [];
  try {
    return await readRawList(index, true);
  } catch {
    const first = `${index}:damaged`;
    const kept = await AsyncStorage.getItem(first);
    if (kept !== raw) await AsyncStorage.setItem(kept === null ? first : `${first}.${Date.now().toString(36)}`, raw);
    return readRawList(index);
  }
}

let changes: Promise<unknown> = Promise.resolve();
/** Every change to a list runs after the one before it, so two at once cannot undo each other. */
function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const next = changes.then(work);
  changes = next.catch(() => {});
  return next;
}

async function writeRawList(index: string, rows: KhutbahRecordingMeta[]): Promise<void> {
  await AsyncStorage.setItem(index, JSON.stringify(rows.sort(sortByCreatedDesc)));
}

export async function listKhutbahRecordings(expected?: string | null): Promise<KhutbahRecordingMeta[]> {
  return readRawList(await activeIndex(expected));
}

export async function getKhutbahRecording(id: string, expected?: string | null): Promise<KhutbahRecordingMeta | null> {
  const rows = await readRawList(await activeIndex(expected));
  return rows.find((r) => r.id === id) ?? null;
}

export function newKhutbahRecordingId(): string {
  return `kb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Persist file from the recorder's temporary URI into app documents + append metadata row.
 */
export async function commitKhutbahRecording(input: {
  owner: string | null;
  tempFileUri: string;
  markersMs?: number[];
  markerNotes?: Record<string, string>;
  durationMillis: number;
  title?: string;
  /** Kept by an unfiled recording, so filing it twice still makes one. */
  id?: string;
  createdAt?: string;
}): Promise<KhutbahRecordingMeta> {
  const index = await activeIndex(input.owner);
  await ensureRecordingsDir();
  const id = input.id ?? newKhutbahRecordingId();
  const dest = permanentRecordingUri(id);
  await FileSystem.copyAsync({ from: input.tempFileUri, to: dest });
  const markersMs = recordingMarkers(input.markersMs, input.durationMillis);
  const meta: KhutbahRecordingMeta = {
    schemaVersion: 1,
    id,
    fileUri: dest,
    markersMs,
    markerNotes: markerNotes(input.markerNotes, markersMs),
    durationMillis: Math.max(0, Math.floor(input.durationMillis)),
    createdAt: input.createdAt ?? new Date().toISOString(),
    title: input.title?.trim() || undefined,
    linkedReflectionId: null,
    source: "record_khutbah_session",
  };
  try {
    await inOrder(async () => {
      const prev = await readForChange(index);
      await writeRawList(index, [meta, ...prev.filter((x) => x.id !== id)]);
    });
  } catch (error) {
    await FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => {});
    throw error;
  }
  // Keep the temporary capture available for retries until metadata is durable.
  if (input.tempFileUri !== dest) {
    await FileSystem.deleteAsync(input.tempFileUri, { idempotent: true }).catch(() => {
      Alert.alert("Recording saved", "A temporary copy could not be removed.");
    });
  }
  return meta;
}

export async function linkKhutbahRecordingToReflection(
  recordingId: string,
  reflectionNoteId: string,
  expected: string | null,
): Promise<void> {
  await inOrder(async () => {
    const index = await activeIndex(expected);
    const rows = await readForChange(index);
    if (!rows.some(row => row.id === recordingId)) throw new Error("Recording unavailable");
    await writeRawList(index, rows.map((r) => (r.id === recordingId ? { ...r, linkedReflectionId: reflectionNoteId } : r)));
  });
}

export async function findRecordingForReflection(
  reflectionNoteId: string,
  expected: string | null,
): Promise<KhutbahRecordingMeta | null> {
  const rows = await readRawList(await activeIndex(expected));
  return rows.find((r) => r.linkedReflectionId === reflectionNoteId) ?? null;
}

export async function deleteKhutbahRecording(id: string, expected: string | null): Promise<void> {
  await inOrder(async () => {
    const index = await activeIndex(expected);
    const rows = await readForChange(index);
    const target = rows.find((r) => r.id === id);
    if (!target) throw new Error("Recording unavailable");
    await FileSystem.deleteAsync(target.fileUri, { idempotent: true });
    await writeRawList(index, rows.filter((r) => r.id !== id));
  });
}

export type RecordingEdit = { title?: string; note?: string; markersMs?: number[]; markerNotes?: Record<string, string> };

/** Reads the latest metadata and replaces only the fields given. */
export function saveRecordingDetails(id: string, edit: RecordingEdit, expected: string | null): Promise<KhutbahRecordingMeta> {
  return inOrder(async () => {
    const index = await activeIndex(expected);
    const rows = await readForChange(index);
    const current = rows.find((row) => row.id === id);
    if (!current) throw new Error("Recording unavailable");
    const markersMs = edit.markersMs ? recordingMarkers(edit.markersMs, current.durationMillis) : current.markersMs ?? [];
    const updated: KhutbahRecordingMeta = {
      ...current,
      title: edit.title === undefined ? current.title : edit.title.trim() || undefined,
      note: edit.note === undefined ? current.note : edit.note.trim() ? edit.note.slice(0, RECORDING_NOTE_LIMIT) : undefined,
      markersMs,
      markerNotes: markerNotes(edit.markerNotes ?? current.markerNotes, markersMs),
    };
    await writeRawList(index, rows.map((row) => (row.id === id ? updated : row)));
    return updated;
  });
}

/** Rows as they were written. A title that looks like an id is escaped inside the text, so it can never match. */
const recordingIds = (raw: string) => [...raw.matchAll(/"id":"(kb_[a-z0-9]+_[a-z0-9]+)"/g)].map((match) => match[1]);

/** Deletes every recording kept with an account, including any in a list that was set aside as unreadable. */
export async function removeOwnedRecordings(owner: string) {
  if (!owner) throw new Error("Missing owner");
  await inOrder(async () => {
    const index = recordingIndex(owner);
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key === index || key.startsWith(`${index}:damaged`));
    const ids = new Set<string>();
    for (const key of keys) for (const id of recordingIds((await AsyncStorage.getItem(key)) ?? "")) ids.add(id);
    const left = await remainingRecordings([...ids].map((id) => ({ id })), (id) =>
      FileSystem.deleteAsync(permanentRecordingUri(id), { idempotent: true }));
    // The lists stay until the audio is gone, so trying again still knows what to delete.
    if (left.length) throw new Error("Some recordings could not be removed");
    for (const key of keys) await AsyncStorage.removeItem(key);
  });
}

const REFLECTION_ID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

/** Moves rows out of the list that was shared by everyone who used this phone, before recordings belonged to an account. */
async function takeOlder(owner: string | null, ids: ReadonlySet<string>, before: string): Promise<number> {
  if (!ids.size) return 0;
  return inOrder(async () => {
    const index = await activeIndex(owner);
    if ((await AsyncStorage.getItem(RECORDINGS_KEY)) !== before) throw new Error("Library changed");
    const older = (await readRawList(RECORDINGS_KEY)).filter((row) => ids.has(row.id));
    const existing = await readForChange(index);
    const have = new Set(existing.map((row) => row.id));
    const fresh = older.filter((row) => !have.has(row.id));
    await writeRawList(index, [...existing, ...fresh]);
    const rest = (JSON.parse(before) as ({ id?: string } | null)[]).filter((row) => !ids.has(row?.id ?? ""));
    if (rest.length) await AsyncStorage.setItem(RECORDINGS_KEY, JSON.stringify(rest));
    else await AsyncStorage.removeItem(RECORDINGS_KEY);
    return fresh.length;
  });
}

export type OlderRecordings = {
  /** Proved to belong to this account and added. */
  added: number;
  /** Not linked to any account. Only the person can say whether they are theirs. */
  unclaimed: number;
  /** Linked to a reflection this account does not hold. */
  elsewhere: number;
};

/**
 * Recordings made before they belonged to an account have no owner on record. One linked to a reflection is checked
 * with the server. For the rest only a number is given: no title, date or audio, until the person says they are theirs.
 */
export async function findOlderRecordings(owner: string | null): Promise<OlderRecordings> {
  await activeIndex(owner);
  const raw = await AsyncStorage.getItem(RECORDINGS_KEY);
  if (!raw) return { added: 0, unclaimed: 0, elsewhere: 0 };
  const verified = new Set<string>();
  let unclaimed = 0;
  let elsewhere = 0;
  for (const row of await readRawList(RECORDINGS_KEY)) {
    const link = row.linkedReflectionId;
    if (!link) {
      unclaimed++;
      continue;
    }
    if (!owner || !supabase || !REFLECTION_ID.test(link)) {
      elsewhere++;
      continue;
    }
    const { data, error } = await supabase.from("deen_notes").select("id").eq("id", link).eq("user_id", owner).maybeSingle();
    if (error) throw error;
    if (data?.id === link) verified.add(row.id);
    else elsewhere++;
  }
  return { added: await takeOlder(owner, verified, raw), unclaimed, elsewhere };
}

/** How many older recordings are on this phone, for deciding whether to offer to look. */
export async function unclaimedRecordings(): Promise<number> {
  return (await readRawList(RECORDINGS_KEY)).length;
}

/** Adds the recordings no account is linked to, after the person has said they are theirs. */
export async function claimOlderRecordings(owner: string | null): Promise<number> {
  const raw = await AsyncStorage.getItem(RECORDINGS_KEY);
  if (!raw) return 0;
  const free = (await readRawList(RECORDINGS_KEY)).filter((row) => !row.linkedReflectionId);
  return takeOlder(owner, new Set(free.map((row) => row.id)), raw);
}
