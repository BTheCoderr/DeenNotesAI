import { test, expect } from "vitest";
import { recordingIndex, ownedNoteKeys, restoreDraft } from "./device-library";
import { notePrefix } from "./ayah-note";

test("isolates accounts, guest, drafts and shared data", () => {
  const ids = [null, "guest", "a", "a:b", "a:b:"];
  expect(new Set(ids.map(recordingIndex)).size).toBe(ids.length);
  const keys = ids.map(id => notePrefix(id) + "94:5");
  const draft = keys[2] + ":draft";
  expect(ownedNoteKeys("a", [...keys, draft, "planner", "settings"])).toEqual([keys[2], draft]);
  expect(() => ownedNoteKeys("", keys)).toThrow();
});
test("only recover a draft against the same saved version", () => {
  const raw = JSON.stringify({ original: "before", body: "after" });
  expect(restoreDraft(raw, "before")).toBe("after");
  expect(restoreDraft(raw, "changed")).toBeUndefined();
  expect(() => restoreDraft("broken", "")).toThrow();
});
