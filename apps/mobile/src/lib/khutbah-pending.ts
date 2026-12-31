import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";

import { commitKhutbahRecording, newKhutbahRecordingId } from "./khutbah-recordings-storage";
import { isKhutbahRecordingActive } from "./mobile-audio-coordinator";
import { scopedStorageKey } from "./owner-scope";

/** A finished recording that is not in the list yet. Written before filing starts, so closing the app cannot lose it. */
export type PendingRecording = {
  id: string;
  /** Inside the cache folder. The full path changes whenever the app is updated. */
  file: string;
  durationMillis: number;
  createdAt: string;
  markersMs: number[];
  markerNotes: Record<string, string>;
  title: string;
};

export const PENDING_RECORDINGS_KEY = "deennotes.mobile.recording-pending.v1";
const SAFE_FILE = /^(?!.*\.\.)[A-Za-z0-9._/-]+\.m4a$/;

const keyFor = (owner: string | null) => scopedStorageKey(PENDING_RECORDINGS_KEY, owner);

function parse(raw: string | null): PendingRecording[] {
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter(
      (row): row is PendingRecording =>
        !!row && typeof row === "object" &&
        typeof row.id === "string" && /^kb_[a-z0-9]+_[a-z0-9]+$/.test(row.id) &&
        typeof row.file === "string" && SAFE_FILE.test(row.file) &&
        typeof row.durationMillis === "number" && typeof row.createdAt === "string",
    );
  } catch {
    return [];
  }
}

export async function readPending(owner: string | null): Promise<PendingRecording[]> {
  return parse(await AsyncStorage.getItem(keyFor(owner)));
}

let changes: Promise<unknown> = Promise.resolve();
function change(owner: string | null, edit: (rows: PendingRecording[]) => PendingRecording[]): Promise<void> {
  const next = changes.then(async () => {
    const rows = edit(await readPending(owner));
    if (rows.length) await AsyncStorage.setItem(keyFor(owner), JSON.stringify(rows));
    else await AsyncStorage.removeItem(keyFor(owner));
  });
  changes = next.catch(() => {});
  return next;
}

/** Null when the file is not in the cache folder, where it could not be found again. */
export function pendingFrom(uri: string, about: { durationMillis: number; markersMs: number[]; markerNotes: Record<string, string>; title: string }): PendingRecording | null {
  const cache = FileSystem.cacheDirectory;
  // iPhone names the same folder with and without /private, so the recorder's own folder is looked for first.
  const file = /\/(ExpoAudio\/[^/]+)$/.exec(uri)?.[1] ?? (cache && uri.startsWith(cache) ? uri.slice(cache.length) : "");
  if (!cache || !SAFE_FILE.test(file)) return null;
  return { id: newKhutbahRecordingId(), file, createdAt: new Date().toISOString(), ...about };
}

export const keepPending = (owner: string | null, row: PendingRecording) => change(owner, (rows) => [row, ...rows.filter((it) => it.id !== row.id)]);
export const forgetPending = (owner: string | null, id: string) => change(owner, (rows) => rows.filter((it) => it.id !== id));

const uriOf = (row: PendingRecording) => `${FileSystem.cacheDirectory ?? ""}${row.file}`;

let filing: Promise<unknown> = Promise.resolve();
/** Files what an interruption left behind. Returns how many were added. One that fails stays for the next time. */
export function filePendingRecordings(owner: string | null): Promise<number> {
  const next = filing.then(async () => {
    let added = 0;
    for (const row of await readPending(owner)) {
      try {
        const info = await FileSystem.getInfoAsync(uriOf(row));
        if (info.exists && info.size > 0) {
          await commitKhutbahRecording({ owner, tempFileUri: uriOf(row), durationMillis: row.durationMillis, markersMs: row.markersMs, markerNotes: row.markerNotes, title: row.title, id: row.id, createdAt: row.createdAt });
          added++;
        }
        await forgetPending(owner, row.id);
      } catch {
        // Left where it is.
      }
    }
    return added;
  });
  filing = next.catch(() => {});
  return next;
}

/** Moves what was recorded before signing in, so Khutbah Studio files it under the account. */
export async function movePendingToAccount(owner: string): Promise<void> {
  const guest = await readPending(null);
  if (!guest.length) return;
  await change(owner, (mine) => [...mine, ...guest.filter((row) => !mine.some((it) => it.id === row.id))]);
  await change(null, () => []);
}

export async function removeOwnedPending(owner: string): Promise<void> {
  for (const row of await readPending(owner)) await FileSystem.deleteAsync(uriOf(row), { idempotent: true });
  await AsyncStorage.removeItem(keyFor(owner));
}

/** Clears capture files nothing points to, such as one left when the phone closed the app while recording. */
export async function sweepTemporaryRecordings(): Promise<void> {
  const dir = `${FileSystem.cacheDirectory ?? ""}ExpoAudio`;
  if (!FileSystem.cacheDirectory || isKhutbahRecordingActive()) return;
  if (!(await FileSystem.getInfoAsync(dir)).exists) return;
  const files = (await FileSystem.readDirectoryAsync(dir)).filter((name) => /^recording-[A-Za-z0-9-]+\.m4a$/.test(name));
  if (!files.length) return;
  const wanted = new Set<string>();
  for (const key of (await AsyncStorage.getAllKeys()).filter((it) => it.startsWith(PENDING_RECORDINGS_KEY))) {
    const raw = await AsyncStorage.getItem(key);
    // An unreadable list may still name a file, so nothing is cleared.
    if (raw && !parse(raw).length) return;
    for (const row of parse(raw)) wanted.add(row.file);
  }
  if (isKhutbahRecordingActive()) return;
  for (const name of files) if (!wanted.has(`ExpoAudio/${name}`)) await FileSystem.deleteAsync(`${dir}/${name}`, { idempotent: true });
}
