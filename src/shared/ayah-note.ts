import { checkedVerseKey } from "./chapter-verse-counts";

export function notePrefix(owner: string | null) {
  return "deennotes.ayah.v1:" + (owner === null ? "guest" : "user." + encodeURIComponent(owner)) + ":";
}

export function localVerseKey(owner: string | null, key: string) {
  const prefix = notePrefix(owner);
  if (!key.startsWith(prefix)) return null;
  const suffix = key.slice(prefix.length);
  if (!/^\d{1,3}:\d{1,3}$/.test(suffix)) return null;
  const [chapter, verse] = suffix.split(":").map(Number);
  return checkedVerseKey(chapter, verse) === suffix ? { chapter, verse } : null;
}

export function searchText(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[\u0640\u064b-\u065f\u0670]/g, "")
    .replace(/[٠-٩]/g, n => String(n.charCodeAt(0) - 1632)).replace(/\s+/g," ").trim();
}

export const AYAH_NOTE_LIMIT = 6000;

export function ayahNoteKey(owner: string | null, chapter: number, verse: number) {
  if (!checkedVerseKey(chapter, verse)) throw new Error("Invalid ayah");
  return notePrefix(owner) + chapter + ":" + verse;
}

export function canSaveAyahNote(original: string, draft: string) {
  return draft.trim().length > 0 && draft.length <= AYAH_NOTE_LIMIT && original !== draft;
}

export function readAyahNote(value: string | null): string {
  if (value === null) return "";
  const row: unknown = JSON.parse(value);
  if (!row || typeof row !== "object" || !("version" in row) || row.version !== 1 ||
      !("body" in row) || typeof row.body !== "string" || !canSaveAyahNote("", row.body)) {
    throw new Error("Unreadable note");
  }
  return row.body;
}

export function encodeAyahNote(body: string): string {
  if (!canSaveAyahNote("", body)) throw new Error("Invalid note");
  return JSON.stringify({ version: 1, body, updatedAt: Date.now() });
}
