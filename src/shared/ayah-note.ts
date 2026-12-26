export const AYAH_NOTE_LIMIT = 6000;

export function ayahNoteKey(owner: string | null, chapter: number, verse: number) {
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > 114 ||
      !Number.isInteger(verse) || verse < 1 || verse > 286) throw new Error("Invalid ayah");
  const scope = owner === null ? "guest" : "user." + encodeURIComponent(owner);
  return "deennotes.ayah.v1:" + scope + ":" + chapter + ":" + verse;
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
  return JSON.stringify({ version: 1, body });
}
