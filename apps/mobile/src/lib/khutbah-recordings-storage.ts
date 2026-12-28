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
}): Promise<KhutbahRecordingMeta> {
  const index = await activeIndex(input.owner);
  await ensureRecordingsDir();
  const id = newKhutbahRecordingId();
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
    createdAt: new Date().toISOString(),
    title: input.title?.trim() || undefined,
    linkedReflectionId: null,
    source: "record_khutbah_session",
  };
  try {
    const prev = await readRawList(index, true);
    await writeRawList(index, [meta, ...prev.filter((x) => x.id !== id)]);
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

export async function updateKhutbahRecordingTitle(
  id: string,
  title: string | undefined,
  expected: string | null,
): Promise<void> {
  const index = await activeIndex(expected);
  const rows = await readRawList(index, true);
  const next = rows.map((r) =>
    r.id === id ? { ...r, title: title?.trim() || undefined } : r,
  );
  await writeRawList(index, next);
}

export async function linkKhutbahRecordingToReflection(
  recordingId: string,
  reflectionNoteId: string,
  expected: string | null,
): Promise<void> {
  const index = await activeIndex(expected);
  const rows = await readRawList(index, true);
  if (!rows.some(row => row.id === recordingId)) throw new Error("Recording unavailable");
  const next = rows.map((r) =>
    r.id === recordingId ? { ...r, linkedReflectionId: reflectionNoteId } : r,
  );
  await writeRawList(index, next);
}

export async function findRecordingForReflection(
  reflectionNoteId: string,
  expected: string | null,
): Promise<KhutbahRecordingMeta | null> {
  const rows = await readRawList(await activeIndex(expected));
  return rows.find((r) => r.linkedReflectionId === reflectionNoteId) ?? null;
}

export async function deleteKhutbahRecording(id: string, expected: string | null): Promise<void> {
  const index = await activeIndex(expected);
  const rows = await readRawList(index, true);
  const target = rows.find((r) => r.id === id);
  const rest = rows.filter((r) => r.id !== id);
  if (!target) throw new Error("Recording unavailable");
  {
    if (target.fileUri !== permanentRecordingUri(id) || /[\\/]/.test(id) || !id) throw new Error("Unexpected recording path");
    await FileSystem.deleteAsync(target.fileUri, { idempotent: true });
  }
  await writeRawList(index, rest);
}

export type RecordingEdit = { title?: string; note?: string; markersMs?: number[]; markerNotes?: Record<string, string> };

let edits: Promise<unknown> = Promise.resolve();
/** Reads the latest metadata and replaces only the fields given. Edits run one after another so none is lost. */
export function saveRecordingDetails(id: string, edit: RecordingEdit, expected: string | null): Promise<KhutbahRecordingMeta> {
  const next = edits.then(async () => {
    const index = await activeIndex(expected);
    const rows = await readRawList(index, true);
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
  edits = next.catch(() => {});
  return next;
}

export async function removeOwnedRecordings(owner: string) {
  if (!owner) throw new Error("Missing owner");
  const index = recordingIndex(owner);
  const raw = await AsyncStorage.getItem(index);
  if (raw === null) return;
  const rows: unknown = JSON.parse(raw);
  if (!Array.isArray(rows)) throw new Error("Invalid recording library");
  const failed = await remainingRecordings(rows, id =>
    FileSystem.deleteAsync(permanentRecordingUri(id), { idempotent: true }));
  if (failed.length) {
    await AsyncStorage.setItem(index, JSON.stringify(failed));
    throw new Error("Some recordings could not be removed");
  }
  await AsyncStorage.removeItem(index);
}

// Pre-account recordings have no reliable owner except a verifiable linked reflection.
// Never expose titles, dates or audio until the server confirms the relationship.
export async function recoverLinkedRecordings(owner: string) {
  if (!owner || !supabase) throw new Error("Sign in required");
  const index = await activeIndex(owner);
  const raw = await AsyncStorage.getItem(RECORDINGS_KEY);
  if (!raw) return 0;
  const legacy = await readRawList(RECORDINGS_KEY);
  const verified: KhutbahRecordingMeta[] = [];
  for (const row of legacy) {
    const link = row.linkedReflectionId;
    if (!link || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(link)) continue;
    const { data, error } = await supabase.from("deen_notes").select("id")
      .eq("id", link).eq("user_id", owner).maybeSingle();
    if (error) throw error;
    if (data?.id === link) verified.push(row);
  }
  if (!verified.length) return 0;
  await activeIndex(owner);
  const existing = await readRawList(index, true);
  if (await AsyncStorage.getItem(RECORDINGS_KEY) !== raw) throw new Error("Library changed");
  const ids = new Set(existing.map(row => row.id));
  const recovered = verified.filter(row => !ids.has(row.id));
  await writeRawList(index, [...existing, ...recovered]);
  const claimed = new Set(verified.map(row => row.id));
  const rest = JSON.parse(raw).filter((row: {id?:string} | null) => !claimed.has(row?.id ?? ""));
  await AsyncStorage.setItem(RECORDINGS_KEY, JSON.stringify(rest));
  return recovered.length;
}
