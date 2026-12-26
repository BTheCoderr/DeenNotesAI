import { expect, it } from "vitest";
import { markerNotes, matchesRecording } from "./khutbah-session";

it("keeps notes only at known markers and supports clearing a note", () => {
  expect(markerNotes({ 1: " Hello ", 2: " ", 3: "wrong" }, [1,2])).toEqual({ 1: "Hello" });
  expect(markerNotes(null, [1])).toEqual({});
  expect(markerNotes({ 1: "x".repeat(510) }, [1])[1]).toHaveLength(500);
});
it("matches Arabic with optional diacritics and case insensitive titles", () => {
  const row = { title: "Friday Prayer", markerNotes: { 1: "الصَّبْر" } };
  expect(matchesRecording(row, "friday   prayer")).toBe(true);
  expect(matchesRecording(row, "الصبر")).toBe(true);
  expect(matchesRecording(row, "unrelated")).toBe(false);
  expect(matchesRecording({}, "")).toBe(true);
});
