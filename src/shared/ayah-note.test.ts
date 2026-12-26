import { expect, it } from "vitest";
import { ayahNoteKey, canSaveAyahNote, encodeAyahNote, readAyahNote } from "./ayah-note";

it("isolates local notes by reader and verse", () => {
  expect(new Set([ayahNoteKey(null,94,5), ayahNoteKey("guest",94,5),
    ayahNoteKey("a",94,5), ayahNoteKey("b",94,5), ayahNoteKey("a",94,6),
    ayahNoteKey("a",93,5)]).size).toBe(6);
});
it("round trips bilingual text and never overwrites unreadable notes with blanks", () => {
  const body = "Today\nالحمد لله";
  expect(readAyahNote(encodeAyahNote(body))).toBe(body);
  expect(readAyahNote(null)).toBe("");
  for (const bad of ["{", "null", '{"version":2,"body":"x"}']) expect(() => readAyahNote(bad)).toThrow();
  expect(canSaveAyahNote(body, body)).toBe(false);
  expect(canSaveAyahNote(body, "  ")).toBe(false);
  expect(canSaveAyahNote("", "x".repeat(6001))).toBe(false);
});
