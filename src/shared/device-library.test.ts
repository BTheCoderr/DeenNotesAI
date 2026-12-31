import { test, expect } from "vitest";
import { remainingRecordings, usableDraft, recordingIndex, ownedNoteKeys, restoreDraft, staleDraft } from "./device-library";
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

test("a damaged draft cannot block the saved note", () => {
  expect(usableDraft("{", "saved")).toBeUndefined();
  expect(usableDraft(JSON.stringify({original:"old",body:"new"}), "saved")).toBeUndefined();
  expect(usableDraft(JSON.stringify({original:"saved",body:""}), "saved")).toBe("");
});
test("cleanup attempts every safe id and retains failures", async () => {
  const attempted: string[] = [];
  const rows = [{id:"kb_a_1"}, {id:"../file"}, null, {id:"kb_b_2"}, {id:"kb_c_3"}];
  const left = await remainingRecordings(rows, async id => {
    attempted.push(id);
    if (id === "kb_b_2") throw new Error("busy");
  });
  expect(attempted).toEqual(["kb_a_1","kb_b_2","kb_c_3"]);
  expect(left).toEqual(rows.slice(1,4));
});

test("offers a draft whose saved thought changed, and nothing else", () => {
  const raw = JSON.stringify({ original: "before", body: "unfinished words" });
  expect(staleDraft(raw, "changed elsewhere")).toBe("unfinished words");
  expect(staleDraft(raw, "before")).toBe("");
  expect(staleDraft(raw, "changed, with unfinished words")).toBe("");
  expect(staleDraft("{", "x")).toBe("");
  expect(staleDraft(null, "x")).toBe("");
});
