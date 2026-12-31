import { notePrefix } from "./ayah-note";

export function recordingIndex(owner: string | null) {
  return "deennotes.recordings.v2:" + notePrefix(owner);
}

export function ownedNoteKeys(owner: string, keys: readonly string[]) {
  if (!owner) throw new Error("Missing owner");
  return keys.filter(key => key.startsWith(notePrefix(owner)));
}

export function restoreDraft(raw: string | null, original: string) {
  if (!raw) return undefined;
  const row = JSON.parse(raw);
  if (typeof row?.body !== "string" || row.body.length > 6000) throw new Error("Invalid draft");
  if (row.original !== original) return undefined;
  return row.body as string;
}

/** Words in a draft that was started from a different saved version. Empty when there is nothing worth offering. */
export function staleDraft(raw: string | null, original: string): string {
  try {
    const row = JSON.parse(raw ?? "null");
    const body = typeof row?.body === "string" ? row.body.trim() : "";
    return row?.original === original || !body || original.includes(body) ? "" : body.slice(0, 6000);
  } catch {
    return "";
  }
}

export async function remainingRecordings(rows: unknown[], remove: (id: string) => Promise<void>) {
  const results = await Promise.allSettled(rows.map(async row => {
    const id = (row as { id?: unknown } | null)?.id;
    if (typeof id !== "string" || !/^kb_[a-z0-9]+_[a-z0-9]+$/.test(id)) throw new Error("Invalid recording id");
    await remove(id);
  }));
  return rows.filter((_, i) => results[i].status === "rejected");
}

export function usableDraft(raw: string | null, original: string) {
  try { return restoreDraft(raw, original); } catch { return undefined; }
}
