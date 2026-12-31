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

vi.mock("expo-file-system/legacy", () => ({ cacheDirectory: "file:///cache/", documentDirectory: "file:///docs/" }));
vi.mock("react-native", () => ({ Alert: { alert: vi.fn() } }));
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

  it("finds and moves notes from before accounts existed, even when guest notes exist too", async () => {
    const notes = "deennotes.mobile.reflectionLibrary.v1";
    store.set(notes, JSON.stringify([{ id: "old" }]));
    expect(await hasGuestLibrary()).toBe(true);
    store.set(`${notes}.guest`, JSON.stringify([{ id: "guest" }]));
    expect(await copyGuestLibrary("me")).toEqual({ copied: 2, waiting: 0 });
    expect(JSON.parse(store.get(`${notes}.me`)!).map((r: { id: string }) => r.id).sort()).toEqual(["guest", "old"]);
    expect(store.has(notes)).toBe(false);
  });

  it("leaves a recording it cannot read behind and says so", async () => {
    store.set(recordingIndex(null), JSON.stringify([{ id: "kb_1_1" }, { title: "no id" }]));
    expect(await copyGuestLibrary("me")).toEqual({ copied: 1, waiting: 1 });
    expect(JSON.parse(store.get(recordingIndex("me"))!)).toEqual([{ id: "kb_1_1" }]);
    expect(JSON.parse(store.get(recordingIndex(null))!)).toEqual([{ title: "no id" }]);
  });

  it("never writes over an account list it cannot fully read", async () => {
    const damaged = JSON.stringify([{ title: "no id" }]);
    store.set(recordingIndex("me"), damaged);
    store.set(recordingIndex(null), JSON.stringify([{ id: "kb_1_1" }]));
    expect(await copyGuestLibrary("me")).toEqual({ copied: 0, waiting: 1 });
    expect(store.get(recordingIndex("me"))).toBe(damaged);
    expect(store.has(recordingIndex(null))).toBe(true);
  });

  it("brings an unfiled recording along", async () => {
    store.set("deennotes.mobile.recording-pending.v1.guest", JSON.stringify([{ id: "kb_a_b", file: "ExpoAudio/recording-1.m4a", durationMillis: 5000, createdAt: "2026-12-25T18:00:00Z", markersMs: [], markerNotes: {}, title: "" }]));
    expect(await hasGuestLibrary()).toBe(true);
    await copyGuestLibrary("me");
    expect(store.has("deennotes.mobile.recording-pending.v1.guest")).toBe(false);
    expect(store.get("deennotes.mobile.recording-pending.v1.me")).toContain("kb_a_b");
  });
});
