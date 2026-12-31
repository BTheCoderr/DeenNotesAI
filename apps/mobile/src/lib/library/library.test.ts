import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, string>());
const disk = vi.hoisted(() => ({ broken: "" }));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getAllKeys: async () => [...store.keys()],
    getItem: async (key: string) => {
      if (disk.broken && key.includes(disk.broken)) throw new Error("disk");
      return store.get(key) ?? null;
    },
    multiGet: async (keys: string[]) => keys.map((key) => [key, store.get(key) ?? null]),
    setItem: async (key: string, value: string) => void store.set(key, value),
    removeItem: async (key: string) => void store.delete(key),
    multiRemove: async (keys: string[]) => keys.forEach((key) => store.delete(key)),
  },
}));
vi.mock("../supabase", () => ({ supabase: null }));
vi.mock("../khutbah-pending", () => ({ movePendingToAccount: vi.fn(async () => {}), readPending: vi.fn(async () => []), removeOwnedPending: vi.fn(async () => {}) }));
vi.mock("../today-rhythm-storage", () => ({ markTodayRhythm: vi.fn() }));
vi.mock("../khutbah-recordings-storage", () => ({ listKhutbahRecordings: vi.fn(async () => []), removeOwnedRecordings: vi.fn() }));

import { clearAllLocalPersistedAppData } from "../account/clear-local-user-state";
import { listKhutbahRecordings } from "../khutbah-recordings-storage";
import { saveAyahNote } from "../notes/ayah-notes";
import { copyGuestLibrary } from "../notes/guest-notes";
import { organize } from "../notes/organize";
import { writeRamadanCompanion, readRamadanCompanion, EMPTY_RAMADAN_COMPANION } from "../ramadan/companion-storage";
import { appendLocalReflection, readReflectionLibrary, REFLECTION_LIBRARY_KEY } from "../reflection-library";
import { scopedStorageKey } from "../owner-scope";
import { addFolder, editItem, emptyMeta, mergeGuestMeta, normalizeMeta, removeFolder, renameFolder, restoreFolder } from "./meta";
import { editLibrary, LIBRARY_META_KEY, readLibraryMeta, removeWithArrangement } from "./meta-storage";
import { arrange, cloudEntry, phoneEntries, reflectionsOn } from "./sources";
import { cleanVerses, parseVerse, versesFromRefs } from "./verse-links";

const library = async (owner: string | null, cloud: Parameters<typeof cloudEntry>[0][] = []) =>
  arrange(cloud.map(cloudEntry), (await phoneEntries(owner)).entries, await readLibraryMeta(owner), new Map([[18, "الكهف"]]));
const note = (id: string, text: string, owner: string | null) =>
  appendLocalReflection({ id, title: "Personal note", short_summary: null, main_reminder: text, note_type: "plain", created_at: "2026-12-30T10:00:00Z" }, owner);

beforeEach(() => {
  store.clear();
  disk.broken = "";
  vi.mocked(listKhutbahRecordings).mockResolvedValue([]);
});

describe("linking ayahs", () => {
  it("understands numbers, Arabic digits and surah names, and refuses ayahs that do not exist", () => {
    expect(parseVerse("18:10")).toBe("18:10");
    expect(parseVerse("١٨:١٠")).toBe("18:10");
    expect(parseVerse("Al-Kahf 10")).toBe("18:10");
    expect(parseVerse("al kahf 10")).toBe("18:10");
    for (const bad of ["18:111", "115:1", "0:1", "Kahf", "", "hello 5"]) expect(parseVerse(bad)).toBeNull();
    expect(cleanVerses(["18:10", "18:10", "2:999", 5, "94:5"])).toEqual(["18:10", "94:5"]);
    expect(versesFromRefs([{ surah: 2, ayah: 286 }, { chapter: 200, verse: 1 }, null])).toEqual(["2:286"]);
  });
});

describe("folders", () => {
  it("keeps what was inside when a folder is removed, and undo puts it back", () => {
    let meta = addFolder(emptyMeta(), "Family", "f1", 1)!;
    meta = editItem(meta, "a", { folder: "f1", tags: ["Patience"] });
    const gone = removeFolder(meta, "f1");
    expect(gone.folders).toEqual([]);
    expect(gone.items.a).toEqual({ tags: ["Patience"] });
    expect(restoreFolder(gone, meta, "f1").items.a.folder).toBe("f1");
    const moved = editItem(addFolder(gone, "Other", "f2", 1)!, "a", { folder: "f2" });
    expect(restoreFolder(moved, meta, "f1").items.a.folder).toBe("f2");
  });
  it("refuses empty, repeated and reserved names", () => {
    const meta = addFolder(emptyMeta(), "Family", "f1")!;
    for (const name of ["", "  ", "family", "FAMILY ", "Inbox"]) expect(addFolder(meta, name, "f2")).toBeNull();
    expect(renameFolder(addFolder(meta, "Work", "f2")!, "f2", "family")).toBeNull();
    expect(renameFolder(meta, "f1", "Home")?.folders[0].name).toBe("Home");
  });
  it("reads only what it understands", () => {
    expect(normalizeMeta({ version: 9, folders: [{ id: "x", name: "y" }] })).toEqual(emptyMeta());
    expect(normalizeMeta({ version: 1, folders: "no", items: { a: { folder: "missing", pinned: true, verses: ["2:999"] } } }).items).toEqual({ a: { pinned: true } });
  });
});

describe("one library", () => {
  it("does the whole journey from the brief, offline, after the app is closed", async () => {
    await saveAyahNote("me", 18, 10, "Ask for mercy");
    await note("local_2", "A second thought", "me");
    await editLibrary("me", (meta) => editItem(meta, "local_2", { verses: ["18:10"] }));
    await editLibrary("me", (meta) => editItem(editItem(addFolder(meta, "Hard days", "f1")!, "ayah-18-10", { folder: "f1" }), "ayah-18-10", { verses: ["94:5"], tags: ["Patience"] }));

    const rows = await library("me");
    const find = (query: string) => organize(rows, query, "recent").map((row) => row.id).sort();
    expect(find("18:10")).toEqual(["ayah-18-10", "local_2"]);
    for (const query of ["94:5", "#patience", "patience", "hard days", "al-kahf mercy", "الكهف mercy", "ash-sharh"]) expect(find(query)).toEqual(["ayah-18-10"]);
    expect(reflectionsOn(rows, "18:10")).toHaveLength(2);
    expect(rows.find((row) => row.id === "ayah-18-10")?.body).toBe("Ask for mercy");
  });

  it("keeps each person's things apart", async () => {
    await note("local_1", "mine", "me");
    await note("local_2", "guest", null);
    await editLibrary("me", (meta) => addFolder(meta, "Private", "f1")!);
    expect((await library("me")).map((row) => row.body)).toEqual(["mine"]);
    expect((await library(null)).map((row) => row.body)).toEqual(["guest"]);
    expect(await library("other")).toEqual([]);
    expect((await readLibraryMeta("other")).folders).toEqual([]);
  });

  it("shows a note that is in the account and on the phone once", async () => {
    await note("same", "phone", "me");
    const rows = await library("me", [{ id: "same", title: "T", note_type: "khutbah", created_at: "2026-12-30T10:00:00Z", short_summary: "", main_reminder: "account" }]);
    expect(rows.map((row) => row.body)).toEqual(["account"]);
  });

  it("finds marker labels and the full text of an account reflection", async () => {
    vi.mocked(listKhutbahRecordings).mockResolvedValue([{ id: "rec", title: "Friday", createdAt: "2026-12-25T18:00:00Z", durationMillis: 1000, markersMs: [5], markerNotes: { 5: "On gratitude" }, note: "Main hall" }] as never);
    const rows = await library("me", [{ id: "c", title: "T", note_type: "plain", created_at: "2026-12-30T10:00:00Z", short_summary: "", main_reminder: "x", key_reminders: ["Visit the sick"] as never }]);
    expect(organize(rows, "gratitude", "recent").map((row) => row.id)).toEqual(["rec"]);
    expect(organize(rows, "visit sick", "recent").map((row) => row.id)).toEqual(["c"]);
  });

  it("says so when one part cannot be read, and still shows the rest", async () => {
    await note("local_1", "here", "me");
    vi.mocked(listKhutbahRecordings).mockRejectedValue(new Error("damaged"));
    const { entries, missing } = await phoneEntries("me");
    expect(missing).toBe(true);
    expect(entries).toHaveLength(1);
  });

  it("deletes a note with its place, and undo brings back both", async () => {
    await note("local_1", "words", "me");
    await editLibrary("me", (meta) => editItem(meta, "local_1", { tags: ["Hope"] }));
    const [row] = await library("me");
    const undo = await removeWithArrangement("me", row.id, row.remove!);
    expect(await library("me")).toEqual([]);
    expect((await readLibraryMeta("me")).items).toEqual({});
    await undo();
    expect((await library("me"))[0].tags).toEqual(["Hope"]);
  });

  it("holds more than twelve duas and removes only the one asked for", async () => {
    const duas = Array.from({ length: 25 }, (_, i) => `Dua number ${i}`);
    await writeRamadanCompanion("me", { ...EMPTY_RAMADAN_COMPANION, duas });
    const rows = await library("me");
    expect(rows).toHaveLength(25);
    await rows[3].remove!();
    expect((await readRamadanCompanion("me")).duas).toEqual(duas.filter((_, i) => i !== 3));
  });
});

describe("storage safety", () => {
  it("never touches the notes, so the version before this one still reads all of them", async () => {
    await note("local_1", "words", "me");
    const key = scopedStorageKey(REFLECTION_LIBRARY_KEY, "me");
    const before = store.get(key);
    await editLibrary("me", (meta) => editItem(meta, "local_1", { tags: ["Hope"], verses: ["2:286"], pinned: true }));
    expect(store.get(key)).toBe(before);
    store.delete(scopedStorageKey(LIBRARY_META_KEY, "me"));
    expect((await library("me"))[0].body).toBe("words");
  });
  it("sets a damaged file aside instead of writing over it", async () => {
    const meta = scopedStorageKey(LIBRARY_META_KEY, "me");
    const notes = scopedStorageKey(REFLECTION_LIBRARY_KEY, "me");
    store.set(meta, "{broken");
    store.set(notes, "[broken");
    await editLibrary("me", (now) => addFolder(now, "New", "f1")!);
    await note("local_1", "words", "me");
    expect(store.get(`${meta}:damaged`)).toBe("{broken");
    expect(store.get(`${notes}:damaged`)).toBe("[broken");
  });
  it("writes nothing when the phone cannot read the notes", async () => {
    await note("local_1", "words", "me");
    disk.broken = "reflectionLibrary";
    await expect(note("local_2", "more", "me")).rejects.toThrow();
    disk.broken = "";
    expect((await readReflectionLibrary("me")).map((row) => row.id)).toEqual(["local_1"]);
  });
  it("loses no change when several happen at once", async () => {
    await Promise.all(["a", "b", "c", "d"].map((id) => note(id, id, "me")));
    await Promise.all(["a", "b", "c", "d"].map((id) => editLibrary("me", (meta) => editItem(meta, id, { pinned: true }))));
    expect(await readReflectionLibrary("me")).toHaveLength(4);
    expect(Object.keys((await readLibraryMeta("me")).items)).toHaveLength(4);
  });
  it("clears one person's library and leaves everyone else's", async () => {
    for (const owner of ["me", "other"]) {
      await note("n", "words", owner);
      await editLibrary(owner, (meta) => addFolder(meta, "F", "f1")!);
    }
    await clearAllLocalPersistedAppData("me");
    expect([...store.keys()].filter((key) => key.endsWith("me"))).toEqual([]);
    expect(await library("other")).toHaveLength(1);
    expect((await readLibraryMeta("other")).folders).toHaveLength(1);
  });
});

describe("bringing guest notes into an account", () => {
  it("joins folders with the same name and never changes what the account arranged", () => {
    const mine = editItem(addFolder(emptyMeta(), "Family", "m1")!, "a", { folder: "m1", tags: ["Mine"] });
    const guest = editItem(editItem(addFolder(emptyMeta(), "family", "g1")!, "a", { folder: "g1", tags: ["Guest"] }), "b", { folder: "g1" });
    const both = mergeGuestMeta(mine, guest);
    expect(both.folders).toHaveLength(1);
    expect(both.items).toEqual({ a: { folder: "m1", tags: ["Mine"] }, b: { folder: "m1" } });
  });
  it("brings the arrangement along with the notes", async () => {
    await note("local_1", "before", null);
    await editLibrary(null, (meta) => editItem(meta, "local_1", { tags: ["Hope"], verses: ["94:5"] }));
    await copyGuestLibrary("me");
    const [row] = await library("me");
    expect([row.tags, row.verses]).toEqual([["Hope"], ["94:5"]]);
  });
});
