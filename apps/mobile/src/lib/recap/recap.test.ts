import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getAllKeys: async () => [...store.keys()],
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
    removeItem: async (key: string) => void store.delete(key),
    multiRemove: async (keys: string[]) => keys.forEach((key) => store.delete(key)),
  },
}));
vi.mock("../supabase", () => ({ supabase: null }));
vi.mock("../khutbah-pending", () => ({ movePendingToAccount: vi.fn(async () => {}), readPending: vi.fn(async () => []), removeOwnedPending: vi.fn(async () => {}) }));
vi.mock("../khutbah-recordings-storage", () => ({ listKhutbahRecordings: vi.fn(async () => []), removeOwnedRecordings: vi.fn(async () => {}) }));

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { clearAllLocalPersistedAppData } from "../account/clear-local-user-state";
import { GRATITUDE_PROMPTS, isGratitudeNote, keepGratitude, listGratitude, nextPrompt, promptIndex, readGratitudeDraft } from "../gratitude/journal";
import { findJourney } from "../journeys/registry";
import { emptyJourneys, join as joinJourney, keepDay } from "../journeys/state";
import { readLibraryMeta } from "../library/meta-storage";
import { bookmarkId, phoneEntries, removeBookmark } from "../library/sources";
import { editLibrary, removeWithArrangement } from "../library/meta-storage";
import { addFolder, editItem } from "../library/meta";
import type { NoteEntry } from "../notes/entries";
import { copyGuestLibrary } from "../notes/guest-notes";
import { addQuranBookmark, getQuranReadingProgress } from "../../services/quranReadingService";
import { addReading, emptyRecap, noteReading, parseRecap, readRecap, setAhead, setReadingNotes } from "./recap-storage";
import { buildWeek, keptSentence } from "./week";

const now = new Date(2026, 11, 31, 21).getTime();
const DAY = 86_400_000;
beforeEach(() => store.clear());

describe("what the recap remembers about reading", () => {
  it("is nothing at all until someone turns it on, and turning it off erases it", async () => {
    await noteReading(18, 10, now);
    expect(store.size).toBe(0);
    await setReadingNotes(null, true);
    await noteReading(18, 10, now);
    await noteReading(18, 4, now);
    expect((await readRecap(null)).days["2026-12-31"]).toEqual({ 18: [4, 10] });
    await setReadingNotes(null, false);
    expect((await readRecap(null)).days).toEqual({});
    expect([...store.values()].join()).not.toContain("2026-12-31");
  });
  it("lets go of anything older than two weeks and refuses an ayah that does not exist", () => {
    const on = { ...emptyRecap(), reading: true, days: { "2026-12-01": { 2: [1, 5] as [number, number] }, "2026-12-20": { 2: [6, 9] as [number, number] } } };
    expect(Object.keys(addReading(on, 1, 1, now).days)).toEqual(["2026-12-20", "2026-12-31"]);
    expect(addReading(on, 1, 8, now)).toBe(on);
    expect(parseRecap("{broken").days).toEqual({});
    expect(parseRecap(JSON.stringify({ version: 1, reading: true, days: { "2026-12-31": { 1: [1, 99], 2: [3, 4] } } })).days).toEqual({ "2026-12-31": { 2: [3, 4] } });
  });
  it("belongs to one account, comes along from before signing in, and goes when the account is deleted", async () => {
    await setReadingNotes(null, true);
    await setAhead(null, "Call my mother", now);
    await copyGuestLibrary("me");
    expect((await readRecap("me")).ahead?.text).toBe("Call my mother");
    expect((await readRecap("someone-else")).ahead).toBeUndefined();
    await clearAllLocalPersistedAppData("me");
    expect((await readRecap("me")).ahead).toBeUndefined();
    expect((await readRecap(null)).ahead?.text).toBe("Call my mother");
  });
});

describe("the week", () => {
  const entry = (kind: NoteEntry["kind"], at: number, id = `${kind}-${at}`): NoteEntry => ({ id, kind, heading: "x", body: "", at, href: "/ramadan" });
  const april = findJourney("30-days-of-gratitude")!;

  it("holds the last seven days only: reading, notes, bookmarks, gratitude and journeys", () => {
    const journeys = keepDay(keepDay(joinJourney(emptyJourneys(), april, now - 20 * DAY), april, 1, "a", now - 10 * DAY), april, 2, "b", now - DAY);
    const recap = { ...emptyRecap(), reading: true, days: { "2026-12-24": { 2: [1, 9] as [number, number] }, "2026-12-25": { 18: [1, 10] as [number, number] }, "2026-12-31": { 18: [8, 20] as [number, number] } } };
    const week = buildWeek({ now, recap, journeys, place: { surahId: 2, ayah: 5, updatedAt: now - 9 * DAY }, entries: [entry("ayah", now - DAY), entry("notes", now - DAY, "local_gratitude_x"), entry("notes", now - 8 * DAY), entry("bookmark", now), entry("dua", 0)] });
    expect(week.read).toEqual({ days: 2, surahs: [{ surah: 18, stretch: [1, 20] }] });
    expect(week.stopped).toBeNull();
    expect(week.bookmarks).toBe(1);
    expect(week.gratitude).toBe(1);
    expect(week.kept).toHaveLength(2);
    expect(week.journeys).toMatchObject([{ kept: 1, next: 3 }]);
    expect(keptSentence(week.kept)).toBe("1 reflection on an ayah and 1 note");
  });
  it("never counts streaks, sets a target or blames anyone", () => {
    const pages = ["../../../app/weekly-recap.tsx", "../../../app/gratitude.tsx", "./week.ts"].map((file) => readFileSync(join(__dirname, file), "utf8").replace(/\/\*\*[\s\S]*?\*\//g, "")).join("\n");
    expect(pages).not.toMatch(/streak|missed|behind|last week|goal|score|percent|don.t break/i);
  });
});

describe("the gratitude journal", () => {
  it("has a question on every day of the year, with none from the April journey", () => {
    for (let day = 0; day < 366; day++) expect(GRATITUDE_PROMPTS[promptIndex(now + day * DAY)]).toBeTruthy();
    expect(nextPrompt(GRATITUDE_PROMPTS.length - 1)).toBe(0);
    const theirs = new Set(findJourney("30-days-of-gratitude")!.days.map((day) => day.question));
    expect(GRATITUDE_PROMPTS.filter((row) => theirs.has(row.question))).toEqual([]);
  });
  it("keeps an ordinary note under Gratitude and leaves the April journey untouched", async () => {
    const id = await keepGratitude("me", GRATITUDE_PROMPTS[0], "  The rain  ", now);
    expect(isGratitudeNote(id)).toBe(true);
    expect(await listGratitude("me")).toEqual([{ id, words: "The rain", at: now }]);
    expect(await listGratitude(null)).toEqual([]);
    expect((await readLibraryMeta("me")).items[id].tags).toEqual(["Gratitude"]);
    expect((await phoneEntries("me")).entries.map((row) => row.id)).toContain(id);
    expect([...store.keys()].some((key) => key.includes("journeys"))).toBe(false);
    await expect(keepGratitude("me", GRATITUDE_PROMPTS[0], "  ")).rejects.toThrow();
  });
  it("reads back only a draft it understands", () => {
    expect(readGratitudeDraft(JSON.stringify({ prompt: 2, words: "tea" }))).toEqual({ prompt: 2, words: "tea" });
    for (const raw of ["", "plain words", JSON.stringify({ prompt: 999, words: "tea" })]) expect(readGratitudeDraft(raw)).toBeNull();
  });
});

describe("removing a bookmark in the Quran tab", () => {
  it("takes away only that one, and Undo brings back its date and its folder", async () => {
    const row = await addQuranBookmark(18, 10);
    await addQuranBookmark(2, 255);
    await editLibrary(null, (meta) => editItem(addFolder(meta, "Friday", "f1", now)!, bookmarkId(row), { folder: "f1" }));
    const undo = await removeWithArrangement(null, bookmarkId(row), () => removeBookmark(row));
    expect((await getQuranReadingProgress()).bookmarks?.map((b) => b.surahId)).toEqual([2]);
    expect((await readLibraryMeta(null)).items[bookmarkId(row)]).toBeUndefined();
    await undo();
    expect((await getQuranReadingProgress()).bookmarks).toContainEqual(row);
    expect((await readLibraryMeta(null)).items[bookmarkId(row)].folder).toBe("f1");
  });
});
