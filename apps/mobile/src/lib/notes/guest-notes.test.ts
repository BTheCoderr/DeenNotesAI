import { beforeEach, describe, expect, it, vi } from "vitest";
import { ayahNoteKey, readAyahNote } from "@shared/ayah-note";

const store = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getAllKeys: async () => [...store.keys()],
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
    removeItem: async (key: string) => void store.delete(key),
  },
}));

vi.mock("../supabase", () => ({ supabase: null }));
vi.mock("../today-rhythm-storage", () => ({ markTodayRhythm: vi.fn() }));

import { recordingIndex } from "@shared/device-library";
import { copyGuestAyahNotes, copyGuestLibrary, hasGuestLibrary } from "./guest-notes";

const note = (body: string, updatedAt = 1000) => JSON.stringify({ version: 1, body, updatedAt });
const mine = ayahNoteKey("me", 94, 5);
const guest = ayahNoteKey(null, 94, 5);

describe("copyGuestAyahNotes", () => {
  beforeEach(() => store.clear());

  it("copies a note with its date and keeps the original", async () => {
    store.set(guest, note("before"));
    expect(await hasGuestLibrary()).toBe(true);
    expect(await copyGuestAyahNotes("me")).toEqual({ copied: 1, waiting: 0 });
    expect(store.get(mine)).toBe(note("before"));
    expect(store.get(guest)).toBe(note("before"));
  });

  it("adds to an existing note once, however often it runs", async () => {
    store.set(guest, note("before"));
    store.set(mine, note("account"));
    await copyGuestAyahNotes("me");
    expect(await copyGuestAyahNotes("me")).toEqual({ copied: 0, waiting: 0 });
    expect(readAyahNote(store.get(mine) ?? null)).toBe("account\n\nbefore");
  });

  it("leaves an ayah with an unsaved draft alone and says so", async () => {
    store.set(guest, note("before"));
    store.set(mine, note("account"));
    store.set(`${mine}:draft`, JSON.stringify({ original: "account", body: "account, changed" }));
    expect(await copyGuestAyahNotes("me")).toEqual({ copied: 0, waiting: 1 });
    expect(store.get(mine)).toBe(note("account"));
  });

  it("copies an unfinished draft", async () => {
    store.set(`${guest}:draft`, JSON.stringify({ original: "", body: "half a thought" }));
    expect(await copyGuestAyahNotes("me")).toEqual({ copied: 1, waiting: 0 });
    expect(store.get(`${mine}:draft`)).toContain("half a thought");
  });

  it("ignores another account and unreadable notes stay put", async () => {
    store.set(ayahNoteKey("other", 1, 1), note("private"));
    store.set(guest, "not json");
    expect(await copyGuestAyahNotes("me")).toEqual({ copied: 0, waiting: 1 });
    expect(store.has(mine)).toBe(false);
  });
});

describe("copyGuestLibrary", () => {
  beforeEach(() => store.clear());

  it("copies plain notes, moves recordings, and is safe to run again", async () => {
    const notes = "deennotes.mobile.reflectionLibrary.v1";
    store.set(`${notes}.guest`, JSON.stringify([{ id: "a" }, { id: "b" }]));
    store.set(`${notes}.me`, JSON.stringify([{ id: "b" }, { id: "c" }]));
    store.set(recordingIndex(null), JSON.stringify([{ id: "kb_1_1" }]));
    expect(await hasGuestLibrary()).toBe(true);
    expect(await copyGuestLibrary("me")).toEqual({ copied: 2, waiting: 0 });
    expect(JSON.parse(store.get(`${notes}.me`)!).map((r: { id: string }) => r.id)).toEqual(["a", "b", "c"]);
    expect(store.has(`${notes}.guest`)).toBe(true);
    expect(store.has(recordingIndex(null))).toBe(false);
    expect(JSON.parse(store.get(recordingIndex("me"))!)).toEqual([{ id: "kb_1_1" }]);
    expect(await copyGuestLibrary("me")).toEqual({ copied: 0, waiting: 0 });
  });
});
