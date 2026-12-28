import { beforeEach, describe, expect, it, vi } from "vitest";
import { ayahNoteKey, readAyahNote } from "@shared/ayah-note";

const store = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getAllKeys: async () => [...store.keys()],
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
  },
}));

import { copyGuestAyahNotes, hasGuestAyahNotes } from "./guest-notes";

const note = (body: string, updatedAt = 1000) => JSON.stringify({ version: 1, body, updatedAt });
const mine = ayahNoteKey("me", 94, 5);
const guest = ayahNoteKey(null, 94, 5);

describe("copyGuestAyahNotes", () => {
  beforeEach(() => store.clear());

  it("copies a note with its date and keeps the original", async () => {
    store.set(guest, note("before"));
    expect(await hasGuestAyahNotes()).toBe(true);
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
