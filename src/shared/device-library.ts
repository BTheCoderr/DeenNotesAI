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
