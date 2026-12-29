import * as FileSystem from "expo-file-system/legacy";

import { preferSkipMobileDownload } from "../network-wifi";

import { fetchVerseAudio } from "../../api/quran";
import { sanitizeReciterIdForDisk, verseAudioDiskKey } from "./audio-cache-keys";

export { verseAudioDiskKey } from "./audio-cache-keys";

export const DEFAULT_AUDIO_MAX_CACHE_MB = 200;

export type AudioCacheRowStatus = "idle" | "downloading" | "ready" | "failed";

export type AudioCacheRow = {
  status: AudioCacheRowStatus;
  /** Local file URI once ready */
  localUri?: string;
  bytes?: number;
  updatedAt: number;
  errorMessage?: string;
};

export type QuranAudioCacheIndexV1 = {
  schemaVersion: 1;
  entries: Record<string, AudioCacheRow>;
};

const INDEX_FILENAME = "quran_audio/index.v1.json";
const ACTIVE = new Set<string>();

function indexUri(): string | null {
  const base = FileSystem.documentDirectory;
  return base ? `${base}${INDEX_FILENAME}` : null;
}

async function ensureBaseDir(): Promise<string | null> {
  const base = FileSystem.documentDirectory;
  if (!base) return null;
  const dir = `${base}quran_audio`;
  const inf = await FileSystem.getInfoAsync(dir);
  if (!inf.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
  return dir;
}

export function extFromUrlOrFormat(audioUrl: string, format?: string): string {
  const f = (format ?? "").toLowerCase();
  if (f.includes("opus")) return ".opus";
  if (f.includes("m4a") || f.includes("aac")) return ".m4a";
  if (f.includes("mp3")) return ".mp3";
  try {
    const u = new URL(audioUrl);
    const dot = u.pathname.lastIndexOf(".");
    if (dot >= 0 && dot < u.pathname.length - 2) {
      const ext = u.pathname.slice(dot).slice(0, 8).toLowerCase();
      if (ext.startsWith(".")) return ext.match(/^\.[\w]+$/)?.[0] ?? ".mp3";
    }
  } catch {
    /* ignore */
  }
  return ".mp3";
}

async function readIndex(): Promise<QuranAudioCacheIndexV1> {
  const uri = indexUri();
  if (!uri) return { schemaVersion: 1, entries: {} };
  try {
    const inf = await FileSystem.getInfoAsync(uri);
    if (!inf.exists) return { schemaVersion: 1, entries: {} };
    const raw = await FileSystem.readAsStringAsync(uri);
    const o = JSON.parse(raw) as Partial<QuranAudioCacheIndexV1>;
    if (o.schemaVersion !== 1 || !o.entries || typeof o.entries !== "object") {
      return { schemaVersion: 1, entries: {} };
    }
    return { schemaVersion: 1, entries: { ...o.entries } };
  } catch {
    return { schemaVersion: 1, entries: {} };
  }
}

async function writeIndex(next: QuranAudioCacheIndexV1): Promise<void> {
  const uri = indexUri();
  if (!uri) return;
  const dir = uri.replace(/index\.v1\.json$/, "");
  const inf = await FileSystem.getInfoAsync(dir);
  if (!inf.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(next), {
    encoding: FileSystem.EncodingType.UTF8,
  });
}

let indexQueue: Promise<unknown> = Promise.resolve();

/**
 * Several ayahs download at once. Every read-change-write of the index takes its turn here, so none can
 * overwrite another's entry. `save: false` leaves the file as it is.
 */
function withIndex<T>(change: (idx: QuranAudioCacheIndexV1) => Promise<{ save: boolean; value: T }>): Promise<T> {
  const turn = indexQueue.then(async () => {
    const idx = await readIndex();
    const { save, value } = await change(idx);
    if (save) await writeIndex(idx);
    return value;
  });
  indexQueue = turn.catch(() => {});
  return turn;
}

function putRow(key: string, row: AudioCacheRow): Promise<void> {
  return withIndex(async (idx) => {
    idx.entries[key] = row;
    return { save: true, value: undefined };
  });
}

/** iOS can move the app's folder on an update, so only the file name in a stored path is trusted. */
function currentUri(stored: string): string {
  const base = FileSystem.documentDirectory;
  return base ? `${base}quran_audio/${stored.slice(stored.lastIndexOf("/") + 1)}` : stored;
}

/** The size of a file that can be played, or 0 when it is missing or empty. */
async function playableBytes(uri: string): Promise<number> {
  const inf = await FileSystem.getInfoAsync(uri);
  return inf.exists && "size" in inf && typeof inf.size === "number" ? inf.size : 0;
}

function localAudioPath(reciterId: string, surah: number, ayah: number, ext: string): string | null {
  const base = FileSystem.documentDirectory;
  if (!base) return null;
  const r = sanitizeReciterIdForDisk(reciterId);
  return `${base}quran_audio/${r}_s${surah}_a${ayah}${ext}`;
}

/** The saved copy for this exact reciter and ayah. A row whose file is missing or empty is dropped, not returned as ready. */
export async function getAudioCacheRow(
  reciterId: string,
  surah: number,
  ayah: number,
): Promise<AudioCacheRow | null> {
  const k = verseAudioDiskKey(reciterId, surah, ayah);
  return withIndex(async (idx) => {
    const row = idx.entries[k];
    if (!row || row.status !== "ready" || !row.localUri) return { save: false, value: row ?? null };
    const localUri = currentUri(row.localUri);
    if ((await playableBytes(localUri).catch(() => 0)) > 0) return { save: false, value: { ...row, localUri } };
    idx.entries[k] = { status: "failed", updatedAt: Date.now(), errorMessage: "missing_file" };
    return { save: true, value: null };
  });
}

/** Forgets a saved ayah whose file would not play, so it streams now and can be saved again later. */
export async function discardCachedAudio(reciterId: string, surah: number, ayah: number): Promise<void> {
  const k = verseAudioDiskKey(reciterId, surah, ayah);
  await withIndex(async (idx) => {
    const row = idx.entries[k];
    if (row?.localUri) await FileSystem.deleteAsync(currentUri(row.localUri), { idempotent: true }).catch(() => {});
    delete idx.entries[k];
    return { save: Boolean(row), value: undefined };
  });
}

/** Removes the oldest files until the total fits. Never the one that was just saved. */
function enforceBudget(maxCacheMb: number, keep: string): Promise<void> {
  const cap = Math.max(32, maxCacheMb) * 1024 * 1024;
  return withIndex(async (idx) => {
    const ready = Object.entries(idx.entries).filter(([, row]) => row.status === "ready" && row.localUri && row.bytes);
    let total = ready.reduce((sum, [, row]) => sum + (row.bytes ?? 0), 0);
    if (total <= cap) return { save: false, value: undefined };
    ready.sort(([, a], [, b]) => a.updatedAt - b.updatedAt);
    for (const [key, row] of ready) {
      if (total <= cap) break;
      if (key === keep) continue;
      await FileSystem.deleteAsync(currentUri(row.localUri ?? ""), { idempotent: true }).catch(() => {});
      total -= row.bytes ?? 0;
      delete idx.entries[key];
    }
    return { save: true, value: undefined };
  });
}

/**
 * Downloads verse audio unless Wi‑Fi–only skips, or duplicate in flight.
 * Does not enqueue the full mushaf — caller batches windows only.
 * The file arrives under a temporary name and is only given its real one once it is whole, so an interrupted
 * download can never be mistaken for a saved ayah.
 */
export async function cacheVerseAudioIfNeeded(opts: {
  reciterId: string;
  surah: number;
  ayah: number;
  audioWifiOnly?: boolean;
  maxCacheMb: number;
}): Promise<{ ok: boolean; localUri?: string; skippedWifi?: boolean; error?: string }> {
  const { reciterId, surah, ayah } = opts;
  const k = verseAudioDiskKey(reciterId, surah, ayah);
  if (ACTIVE.has(k)) return { ok: false, error: "in_flight" };
  ACTIVE.add(k);
  let part: string | null = null;
  try {
    const saved = await getAudioCacheRow(reciterId, surah, ayah);
    if (saved?.status === "ready" && saved.localUri) {
      await putRow(k, { ...saved, updatedAt: Date.now() });
      return { ok: true, localUri: saved.localUri };
    }
    if ((await preferSkipMobileDownload(opts.audioWifiOnly ?? false)).skip) return { ok: false, skippedWifi: true };

    const meta = await fetchVerseAudio(surah, ayah, reciterId);
    const dest = localAudioPath(reciterId, surah, ayah, extFromUrlOrFormat(meta.audioUrl, meta.format));
    if (!dest) return { ok: false, error: "no_document_dir" };
    await ensureBaseDir();
    part = `${dest}.part`;
    const dl = await FileSystem.downloadAsync(meta.audioUrl, part);
    if (dl.status < 200 || dl.status >= 300) throw new Error(`audio_http_${dl.status}`);
    const header = (name: string) => Object.entries(dl.headers ?? {}).find(([h]) => h.toLowerCase() === name)?.[1];
    if (/^(text\/|application\/(json|xml))/i.test(header("content-type") ?? "")) throw new Error("audio_not_audio");
    const bytes = await playableBytes(part);
    const expected = header("content-encoding") ? NaN : Number(header("content-length"));
    if (!bytes || (expected > 0 && bytes < expected)) throw new Error("audio_incomplete");

    await FileSystem.deleteAsync(dest, { idempotent: true });
    await FileSystem.moveAsync({ from: part, to: dest });
    part = null;
    await putRow(k, { status: "ready", localUri: dest, bytes, updatedAt: Date.now() });
    await enforceBudget(opts.maxCacheMb || DEFAULT_AUDIO_MAX_CACHE_MB, k);
    return { ok: true, localUri: dest };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    if (part) {
      await FileSystem.deleteAsync(part, { idempotent: true }).catch(() => {});
      await putRow(k, { status: "failed", updatedAt: Date.now(), errorMessage: error }).catch(() => {});
    }
    return { ok: false, error };
  } finally {
    ACTIVE.delete(k);
  }
}

/** Prefetch a small window of ayāt (caller supplies list). */
export async function prefetchAyahWindow(
  reciterId: string,
  surah: number,
  ayahs: number[],
  opts: { audioWifiOnly?: boolean; maxCacheMb: number },
): Promise<void> {
  for (const ayah of ayahs) {
    void cacheVerseAudioIfNeeded({
      reciterId,
      surah,
      ayah,
      audioWifiOnly: opts.audioWifiOnly,
      maxCacheMb: opts.maxCacheMb,
    });
    await new Promise((r) => setTimeout(r, 40));
  }
}

export type SavedRecitation = { ayahs: number; surahs: number; bytes: number };

/** What is kept on this phone, for every reciter together. */
export async function savedRecitation(): Promise<SavedRecitation> {
  const ready = Object.entries((await readIndex()).entries).filter(([, row]) => row.status === "ready");
  return {
    ayahs: ready.length,
    surahs: new Set(ready.map(([key]) => key.split(":").at(-2))).size,
    bytes: ready.reduce((sum, [, row]) => sum + (row.bytes ?? 0), 0),
  };
}

export async function clearSavedRecitation(): Promise<void> {
  const base = FileSystem.documentDirectory;
  if (!base) return;
  await withIndex(async () => {
    await FileSystem.deleteAsync(`${base}quran_audio`, { idempotent: true });
    return { save: false, value: undefined };
  });
}
