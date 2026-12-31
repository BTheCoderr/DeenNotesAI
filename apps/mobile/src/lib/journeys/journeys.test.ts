import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const phone = vi.hoisted(() => ({ data: new Map<string, string>(), fail: "" }));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => phone.data.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      if (phone.fail && key.startsWith(phone.fail)) throw new Error("full");
      phone.data.set(key, value);
    },
    removeItem: async (key: string) => void phone.data.delete(key),
    getAllKeys: async () => [...phone.data.keys()],
    multiRemove: async (keys: string[]) => keys.forEach((key) => phone.data.delete(key)),
  },
}));
vi.mock("../supabase", () => ({ supabase: null }));
vi.mock("../khutbah-pending", () => ({ movePendingToAccount: vi.fn(async () => {}), readPending: vi.fn(async () => []), removeOwnedPending: vi.fn(async () => {}) }));

import { checkedVerseKey } from "@shared/chapter-verse-counts";

import { addFolder, editItem, emptyMeta, removeFolder } from "../library/meta";
import { editLibrary, readLibraryMeta } from "../library/meta-storage";
import { copyGuestLibrary } from "../notes/guest-notes";
import { appendLocalReflection, readReflectionLibrary, removeLocalReflection } from "../reflection-library";
import { developmentClock } from "./clock";
import { keepJourneyDay } from "./keep";
import { keepPendingEvent, takePendingEvent } from "./pending-link";
import { CONTENT } from "./content";
import { canJoin, findJourney, JOURNEYS, SEVEN_DAYS_SLUG } from "./registry";
import { OPENING_WORDS, planJourneyReminders } from "./reminders";
import { allowedClock, beginAgain, emptyJourneys, join, keepDay, kept, nextDay, notesOnJourneys, parseJourneys, pause, resume, standing } from "./state";
import { editJourneys, JOURNEYS_KEY, onJourneySaveFailed, readJourneys } from "./storage";
import { journeyShelf } from "./shelf";
import { eventDate, featuredJourney, journeyWindow, ramadanMoments, seasonIsNear, type RamadanMoments } from "./window";
import { nextFastTime, timeLeft } from "../ramadan/next-fast-time";
import { addLocalDays, midnight, wallAt } from "@shared/zoned-time";

const seven = findJourney(SEVEN_DAYS_SLUG)!;
const at = (iso: string) => Date.parse(iso);
const phase = (slug: string, iso: string, moments: RamadanMoments | null = null) => journeyWindow(findJourney(slug)!, at(iso), moments).phase;
const NONE = () => ({ state: "none" as const, at: 0 });

beforeEach(() => {
  phone.data.clear();
  phone.fail = "";
});
afterEach(() => void vi.useRealTimers());

describe("the calendar", () => {
  it("opens and closes the seven days at midnight in New York, and not a minute either side", () => {
    expect(phase(SEVEN_DAYS_SLUG, "2027-01-10T23:59:59-05:00")).toBe("upcoming");
    expect(phase(SEVEN_DAYS_SLUG, "2027-01-11T00:00:00-05:00")).toBe("active");
    expect(phase(SEVEN_DAYS_SLUG, "2027-01-17T23:59:59-05:00")).toBe("active");
    expect(phase(SEVEN_DAYS_SLUG, "2027-01-18T00:00:00-05:00")).toBe("ended");
  });
  it("is the same moment everywhere", () => {
    // Already Monday morning in Riyadh, still Sunday in New York.
    expect(phase(SEVEN_DAYS_SLUG, "2027-01-11T07:59:00+03:00")).toBe("upcoming");
    expect(phase(SEVEN_DAYS_SLUG, "2027-01-11T08:00:00+03:00")).toBe("active");
    expect(eventDate(journeyWindow(seven, at("2027-01-01T00:00:00Z"), null).opensAt!)).toBe("Monday, January 11");
  });
  it("uses summer time for the spring events", () => {
    expect(midnight("2027-04-01", "America/New_York")).toBe(at("2027-04-01T00:00:00-04:00"));
    expect(phase("30-days-of-gratitude", "2027-04-30T23:59:59-04:00")).toBe("active");
    expect(phase("30-days-of-gratitude", "2027-05-01T00:00:00-04:00")).toBe("ended");
  });
  it("keeps the clock time across a clock change", () => {
    // New York moves its clocks on March 14, 2027.
    const before = at("2027-03-10T18:00:00-05:00");
    expect(addLocalDays(before, 14, "America/New_York")).toBe(at("2027-03-24T18:00:00-04:00"));
    expect(wallAt(addLocalDays(before, 14, "America/New_York"), "America/New_York").hour).toBe(18);
  });
  it("has the seven approved ayahs", () => {
    expect(seven.days.map((day) => day.theme)).toEqual(["Intention", "Gratitude", "Patience", "Mercy", "Trust in Allah", "Forgiveness", "Hope"]);
    expect(seven.days.map((day) => day.verse)).toEqual(["6:162", "14:7", "2:153", "18:10", "65:3", "39:53", "94:5"]);
  });
});

describe("what the ten journeys hold", () => {
  it("is finished for all ten, each with its own length", () => {
    expect(JOURNEYS.map((row) => [row.slug, row.days.length])).toEqual([
      ["7-days-of-quran", 7], ["gentle-return", 7], ["prepare-for-ramadan", 6], ["ramadan-companion", 29], ["last-ten-nights", 10],
      ["after-ramadan", 7], ["30-days-of-gratitude", 30], ["quran-journal", 7], ["discover-al-fatihah", 7], ["month-of-reflection", 30],
    ]);
    expect(JOURNEYS.every(canJoin)).toBe(true);
  });
  it("never asks the same thing twice in a journey, and only points at ayahs that exist", () => {
    for (const { slug, days } of JOURNEYS) {
      expect(new Set(days.map((day) => day.question)).size, slug).toBe(days.length);
      expect(new Set(days.map((day) => day.theme)).size, slug).toBe(days.length);
      for (const { verse, review } of days) {
        if (verse) expect(checkedVerseKey(...(verse.split(":").map(Number) as [number, number]))).toBe(verse);
        if (review) expect(review[0] >= 1 && review[1] < days.length && review[0] < review[1]).toBe(true);
      }
    }
  });
  it("covers the agreed themes, the seven verses in order, and a look back each week", () => {
    expect(findJourney("gentle-return")!.days.map((day) => day.theme)).toEqual(["Intention", "Gratitude", "Forgiveness", "Remembrance", "Patience", "Hope", "Moving forward"]);
    expect(findJourney("discover-al-fatihah")!.days.map((day) => day.verse)).toEqual([1, 2, 3, 4, 5, 6, 7].map((n) => `1:${n}`));
    expect(findJourney("month-of-reflection")!.days.flatMap((day, index) => (day.review ? [index + 1] : []))).toEqual([7, 14, 21, 28]);
  });
  it("scores nothing, blames nobody and never claims to know the night", () => {
    const words = JSON.stringify(CONTENT);
    expect(words).not.toMatch(/you missed|don.t miss|falling behind|catch up|points|reward|guarantee|unlimited/i);
    expect(findJourney("last-ten-nights")!.about).toContain("No one knows for certain which night is Laylat al-Qadr");
    expect(words).not.toMatch(/(tonight|this) is laylat/i);
  });
});

// Made-up times for the test, not real prayer times.
const month = (length: number, first: string) =>
  Array.from({ length }, (_, i) => ({ hijriDay: i + 1, gregorianDate: "", fajrMs: null, maghribMs: at(first) + i * 86_400_000 }));

describe("the Ramadan events", () => {
  const start = at("2027-02-07T17:30:00-05:00");
  const moments = ramadanMoments(month(29, "2027-02-08T17:30:00-05:00"), start, "America/New_York")!;
  const near = (ms: number, by: number) => new Date(ms + by).toISOString();
  const window = (slug: string, own: RamadanMoments | null) => journeyWindow(findJourney(slug)!, start, own);
  it("runs on the campaign dates alone when no calendar is known", () => {
    expect(phase("prepare-for-ramadan", "2027-02-07T23:59:00-05:00")).toBe("active");
    expect(phase("prepare-for-ramadan", "2027-02-08T00:00:00-05:00")).toBe("ended");
    expect(phase("ramadan-companion", "2027-02-08T00:00:00-05:00")).toBe("active");
    expect(phase("last-ten-nights", "2027-02-27T15:59:00-05:00")).toBe("upcoming");
    expect(phase("last-ten-nights", "2027-02-27T16:00:00-05:00")).toBe("active");
    expect(phase("after-ramadan", "2027-03-22T23:59:00-04:00")).toBe("active");
    expect(phase("after-ramadan", "2027-03-23T00:00:00-04:00")).toBe("ended");
  });
  it("opens with someone's own Ramadan when that comes first, and never closes on them early", () => {
    expect(phase("ramadan-companion", near(start, -1), moments)).toBe("upcoming");
    expect(phase("ramadan-companion", near(start, 0), moments)).toBe("active");
    // A month that began a day later runs past the campaign's end.
    const later = ramadanMoments(month(30, "2027-02-09T17:30:00-05:00"), start + 86_400_000, "America/New_York")!;
    expect(later.endMs).toBeGreaterThan(at("2027-03-09T00:00:00-05:00"));
    expect(phase("ramadan-companion", near(later.endMs, -1), later)).toBe("active");
    expect(phase("ramadan-companion", near(later.endMs, 0), later)).toBe("ended");
    expect(window("ramadan-companion", later).opensAt).toBe(at("2027-02-08T00:00:00-05:00"));
  });
  it("tells campaign dates and someone's own dates apart", () => {
    expect(window("last-ten-nights", moments).season).toEqual({ from: moments.lastTenMs, to: moments.endMs, timeZone: "America/New_York" });
    expect(window("last-ten-nights", null).season).toBeNull();
    expect(window("prepare-for-ramadan", moments).season).toBeNull();
    // Fourteen days later by the clock, with the change to summer time in between.
    expect(wallAt(window("after-ramadan", moments).season!.to, "America/New_York")).toMatchObject({ month: 3, day: 22, hour: 17, minute: 30 });
  });
  it("never guesses a date it was not given", () => {
    expect(ramadanMoments(month(25, "2027-02-08T17:30:00-05:00"), start, "America/New_York")).toBeNull();
    expect(ramadanMoments(month(30, "2027-02-08T17:30:00-05:00").slice(1), start, "America/New_York")).toBeNull();
    expect(ramadanMoments([], null, undefined)).toBeNull();
  });
  it("does not open again for the Ramadan after", () => {
    const next = ramadanMoments(month(30, "2028-01-28T17:20:00-05:00"), at("2028-01-27T17:20:00-05:00"), "America/New_York");
    expect(phase("ramadan-companion", "2027-08-01T12:00:00Z", next)).toBe("ended");
  });
  it("asks for the prayer calendar only near the season", () => {
    expect(seasonIsNear(at("2027-01-02T12:00:00Z"))).toBe(false);
    expect(seasonIsNear(at("2027-01-20T12:00:00Z"))).toBe(true);
    expect(seasonIsNear(at("2027-06-01T12:00:00Z"))).toBe(false);
  });
  it("counts to the next Fajr or Maghrib, and only during the month", () => {
    const days = [{ hijriDay: 1, gregorianDate: "", fajrMs: start + 12 * 3_600_000, maghribMs: start + 24 * 3_600_000 }];
    expect(nextFastTime(days, start, start - 1)).toBeNull();
    expect(nextFastTime(days, start, start)).toEqual({ name: "Fajr", at: start + 12 * 3_600_000 });
    expect(nextFastTime(days, start, start + 13 * 3_600_000)?.name).toBe("Maghrib");
    expect(nextFastTime(days, start, start + 25 * 3_600_000)).toBeNull();
    expect([timeLeft(1), timeLeft(3_600_000), timeLeft(7_500_000)]).toEqual(["1 minute", "1 hour", "2 hours 5 minutes"]);
  });
});

describe("when events overlap", () => {
  const during = at("2027-03-01T12:00:00-05:00");
  const companion = findJourney("ramadan-companion")!;
  it("puts the Last Ten Nights first, and keeps the Ramadan Companion open", () => {
    const state = join(emptyJourneys(), companion, at("2027-02-08T09:00:00-05:00"));
    const shelf = journeyShelf(state, during, null);
    expect(shelf.featured?.journey.slug).toBe("last-ten-nights");
    expect(shelf.going.map((row) => row.journey.slug)).toEqual(["ramadan-companion"]);
    expect(shelf.open.map((row) => row.journey.slug)).toEqual(["last-ten-nights"]);
    // Not joined, it is still one tap away.
    expect(journeyShelf(emptyJourneys(), during, null).open.map((row) => row.journey.slug)).toEqual(["last-ten-nights", "ramadan-companion"]);
  });
  it("steps back once someone has paused or finished it", () => {
    const last = findJourney("last-ten-nights")!;
    let state = join(join(emptyJourneys(), companion, during), last, during);
    expect(journeyShelf(pause(state, last.slug, during), during, null).featured?.journey.slug).toBe("ramadan-companion");
    for (let day = 1; day <= 10; day++) state = keepDay(state, last, day, `n${day}`, during);
    expect(journeyShelf(state, during, null).featured?.journey.slug).toBe("ramadan-companion");
  });
  it("keeps every journey on one shelf through the whole year", () => {
    for (let ms = at("2027-01-01T00:00:00Z"); ms < at("2028-01-01T00:00:00Z"); ms += 5 * 86_400_000) {
      const { going, open, upcoming, done, past } = journeyShelf(emptyJourneys(), ms, null);
      expect([going, open, upcoming, done, past].flat().map((row) => row.journey.slug).sort()).toEqual(JOURNEYS.map((row) => row.slug).sort());
    }
  });
  it("lists what someone kept, and keeps it after the event", () => {
    const state = keepDay(join(emptyJourneys(), companion, during), companion, 3, "n", during);
    expect(state.mine[companion.slug].current.days[3]).toEqual({ noteId: "n", theme: "Before dawn", savedAt: during });
    expect(parseJourneys(JSON.parse(JSON.stringify(state)))).toEqual(state);
    expect(journeyShelf(state, at("2027-12-01T00:00:00Z"), null).collections).toEqual([{ journey: companion, kept: 1 }]);
  });
  it("accepts a future campaign without any other change", () => {
    const next = { ...seven, id: "seven-days-2028", slug: "next-year", starts: "2028-01-10T00:00", ends: "2028-01-17T00:00", priority: 200 };
    expect(featuredJourney(at("2028-01-11T12:00:00Z"), null, NONE, [...JOURNEYS, next])).toBe(next);
  });
});

describe("one person's place", () => {
  const day1 = at("2027-01-11T09:00:00-05:00");
  it("goes through all seven days and finishes once", () => {
    let state = join(emptyJourneys(), seven, day1);
    for (let day = 1; day <= 7; day++) {
      expect(nextDay(seven, state.mine[seven.slug].current)).toBe(day);
      expect(state.mine[seven.slug].current.completedAt).toBeUndefined();
      state = keepDay(state, seven, day, `n${day}`, day1 + day);
    }
    expect(nextDay(seven, state.mine[seven.slug].current)).toBeNull();
    expect(state.mine[seven.slug].current.completedAt).toBe(day1 + 7);
    expect(keepDay(state, seven, 3, "n3", day1 + 99).mine[seven.slug].current.completedAt).toBe(day1 + 7);
    expect(state.mine[seven.slug].current.days[2]).toMatchObject({ theme: "Gratitude", verse: "14:7", surah: 14, ayah: 7, noteId: "n2" });
  });
  it("lets someone who joined in the last hour finish long after", () => {
    let state = join(emptyJourneys(), seven, at("2027-01-17T23:30:00-05:00"));
    state = keepDay(state, seven, 1, "a", at("2027-01-17T23:40:00-05:00"));
    const later = at("2027-02-16T10:00:00-05:00");
    expect(journeyWindow(seven, later, null).phase).toBe("ended");
    expect(standing(state, seven.slug).state).toBe("going");
    expect(featuredJourney(later, null, (slug) => standing(state, slug))?.slug).toBe(seven.slug);
    for (let day = 2; day <= 7; day++) state = keepDay(state, seven, day, `n${day}`, later);
    expect(standing(state, seven.slug)).toEqual({ state: "done", at: later });
  });
  it("has no missed days, only the next one", () => {
    const state = keepDay(join(emptyJourneys(), seven, day1), seven, 1, "a", day1);
    expect(nextDay(seven, state.mine[seven.slug].current)).toBe(2);
    // Days can be taken in any order, and the first open one is offered next.
    expect(nextDay(seven, keepDay(state, seven, 5, "b", day1).mine[seven.slug].current)).toBe(2);
  });
  it("pauses, resumes and begins again without losing anything", () => {
    let state = keepDay(join(emptyJourneys(), seven, day1), seven, 1, "a", day1);
    state = pause(state, seven.slug, day1 + 5);
    expect(standing(state, seven.slug).state).toBe("paused");
    expect(featuredJourney(day1, null, (slug) => standing(state, slug))?.slug).not.toBe(seven.slug);
    state = resume(state, seven.slug);
    expect(kept(state.mine[seven.slug].current)).toBe(1);
    expect(join(state, seven, day1 + 9)).toBe(state);
    expect(beginAgain(state, seven.slug, day1)).toBe(state);
    for (let day = 2; day <= 7; day++) state = keepDay(state, seven, day, `n${day}`, day1);
    state = beginAgain(state, seven.slug, day1 + 100);
    expect(state.mine[seven.slug]).toMatchObject({ current: { run: 2, days: {} }, past: [{ run: 1 }] });
    expect(notesOnJourneys(state).get("a")).toMatchObject({ run: 1, day: 1 });
  });
  it("shows one journey on Today, and only when there is something to say", () => {
    expect(featuredJourney(at("2026-12-01T12:00:00Z"), null, NONE)).toBeNull();
    expect(featuredJourney(at("2027-01-02T12:00:00Z"), null, NONE)?.slug).toBe(SEVEN_DAYS_SLUG);
    expect(featuredJourney(day1, null, NONE)?.slug).toBe(SEVEN_DAYS_SLUG);
    // Something unfinished is never offered, even while its dates are on.
    const draft = [{ ...findJourney("30-days-of-gratitude")!, content: "draft" as const }];
    expect(featuredJourney(at("2027-04-05T12:00:00Z"), null, NONE, draft)).toBeNull();
    expect(featuredJourney(at("2027-08-20T12:00:00Z"), null, NONE)).toBeNull();
  });
  it("reads only what it understands", () => {
    expect(parseJourneys({ version: 2 })).toBeNull();
    expect(parseJourneys({ version: 1, mine: { x: { current: { run: 1, joinedAt: 5, days: { 1: { noteId: 4 }, z: {} } } }, y: null } })).toMatchObject({ mine: { x: { current: { days: {} } } } });
  });
});

const keep = (owner: string | null, day: number, reflection: string, takeaway = "") => keepJourneyDay({ owner, journey: seven, run: 1, day, reflection, takeaway });

describe("keeping a day", () => {
  it("writes one note, files it, and makes the collection only the first time", async () => {
    await editJourneys("me", (state) => join(state, seven, 1000));
    expect(await keep("me", 1, "my own words", "go slowly")).toEqual({ finished: false, collectionMade: true, filed: true });
    expect(await keep("me", 2, "thankful")).toEqual({ finished: false, collectionMade: false, filed: true });
    const notes = await readReflectionLibrary("me");
    expect(notes).toHaveLength(2);
    const first = notes.find((row) => row.main_reminder === "my own words")!;
    expect(first).toMatchObject({ title: "Day 1, Intention", short_summary: "go slowly" });
    const meta = await readLibraryMeta("me");
    expect(meta.folders).toMatchObject([{ name: seven.title, journey: seven.slug }]);
    expect(meta.items[first.id]).toEqual({ folder: meta.folders[0].id, tags: ["Intention"], verses: ["6:162"] });
    // The journey points at the note and never holds the words.
    expect(phone.data.get(`${JOURNEYS_KEY}.me`)).not.toContain("my own words");
    expect(phone.data.get(`${JOURNEYS_KEY}.me`)).not.toContain("go slowly");
  });
  it("saves again over the same note, and leaves it where the person moved it", async () => {
    await editJourneys("me", (state) => join(state, seven, 1000));
    await keep("me", 1, "one");
    const id = (await readReflectionLibrary("me"))[0].id;
    await editLibrary("me", (meta) => editItem(addFolder(meta, "Mine", "f_mine")!, id, { folder: "f_mine", tags: ["work"], pinned: true }));
    await keep("me", 1, "one, and more");
    expect((await readReflectionLibrary("me")).map((row) => row.main_reminder)).toEqual(["one, and more"]);
    expect((await readLibraryMeta("me")).items[id]).toMatchObject({ folder: "f_mine", tags: ["work"], pinned: true });
  });
  it("does not make a folder again after the person removed it", async () => {
    await editJourneys("me", (state) => join(state, seven, 1000));
    await keep("me", 1, "one");
    await editLibrary("me", (meta) => removeFolder(meta, meta.folders[0].id));
    expect((await keep("me", 2, "two")).collectionMade).toBe(false);
    expect((await readLibraryMeta("me")).folders).toEqual([]);
  });
  it("uses a folder that already has the name", async () => {
    await editLibrary("me", () => addFolder(emptyMeta(), seven.title, "f_own")!);
    await editJourneys("me", (state) => join(state, seven, 1000));
    expect((await keep("me", 1, "one")).collectionMade).toBe(false);
    expect(Object.values((await readLibraryMeta("me")).items)[0].folder).toBe("f_own");
  });
  it("leaves earlier notes exactly as they were", async () => {
    const old = { id: "local_old", title: "Personal note", main_reminder: "from before", short_summary: null, note_type: "plain", created_at: "2026-01-01T00:00:00Z" };
    await appendLocalReflection(old, "me");
    await editLibrary("me", (meta) => editItem(meta, "local_old", { verses: ["6:162"], tags: ["dawn"] }));
    const ayahKey = "deennotes:v1:me:local-ayah-note:6:162";
    phone.data.set(ayahKey, "untouched");
    await editJourneys("me", (state) => join(state, seven, 1000));
    for (let day = 1; day <= 7; day++) await keep("me", day, `day ${day}`);
    await editJourneys("me", (state) => beginAgain(state, seven.slug, 5000));
    await editJourneys("me", (state) => pause(state, seven.slug, 6000));
    const notes = await readReflectionLibrary("me");
    expect(notes).toHaveLength(8);
    expect(notes.find((row) => row.id === "local_old")).toMatchObject(old);
    expect((await readLibraryMeta("me")).items.local_old).toEqual({ verses: ["6:162"], tags: ["dawn"] });
    expect(phone.data.get(ayahKey)).toBe("untouched");
  });
  it("keeps the words when the last step fails, and makes no second note on trying again", async () => {
    await editJourneys("me", (state) => join(state, seven, 1000));
    phone.fail = "deennotes.mobile.library";
    expect(await keep("me", 1, "one")).toMatchObject({ filed: false });
    phone.fail = JOURNEYS_KEY;
    const told = vi.fn();
    const stop = onJourneySaveFailed(told);
    await expect(keep("me", 2, "two")).rejects.toThrow();
    expect(told).toHaveBeenCalledTimes(1);
    stop();
    phone.fail = "";
    await keep("me", 2, "two");
    expect(await readReflectionLibrary("me")).toHaveLength(2);
    await expect(keep("me", 3, "   ")).rejects.toThrow();
  });
  it("still counts a day after its note is deleted", async () => {
    await editJourneys("me", (state) => join(state, seven, 1000));
    await keep("me", 1, "one");
    await removeLocalReflection((await readReflectionLibrary("me"))[0].id, "me");
    expect(nextDay(seven, (await readJourneys("me")).mine[seven.slug].current)).toBe(2);
  });
  it("never mixes a guest and an account, and can bring a guest's journey in", async () => {
    await editJourneys(null, (state) => join(state, seven, 1000));
    await keep(null, 1, "guest words");
    expect((await readJourneys("me")).mine).toEqual({});
    expect(await readReflectionLibrary("me")).toEqual([]);
    await copyGuestLibrary("me");
    const mine = await readJourneys("me");
    const noteId = mine.mine[seven.slug].current.days[1].noteId;
    expect((await readReflectionLibrary("me")).map((row) => row.id)).toEqual([noteId]);
    expect((await readJourneys("other")).mine).toEqual({});
    // Bringing it in twice changes nothing.
    await copyGuestLibrary("me");
    expect(await readJourneys("me")).toEqual(mine);
  });
  it("sets a damaged file aside", async () => {
    phone.data.set(`${JOURNEYS_KEY}.me`, "{broken");
    await editJourneys("me", (state) => join(state, seven, 1000));
    expect(phone.data.get(`${JOURNEYS_KEY}.me:damaged`)).toBe("{broken");
  });
});

describe("reminders", () => {
  const joined = (clock = { hour: 19, minute: 0 }) => ({ ...join(emptyJourneys(), seven, 1000), remind: { [seven.slug]: clock } });
  const noon = new Date(2027, 0, 12, 12).getTime();
  it("sends one a day at the chosen time, for a week at most, and nothing about the journey", () => {
    const plan = planJourneyReminders(joined(), noon);
    expect(plan).toHaveLength(7);
    expect(new Set(plan.map((row) => row.at.toDateString())).size).toBe(7);
    expect(plan.every((row) => row.at.getHours() === 19)).toBe(true);
    for (const { body } of plan) expect(body).not.toMatch(/quran|ayah|day \d|missed|streak|intention/i);
  });
  it("stays quiet on a day that already has a reflection, and asks only for what is left", () => {
    const state = keepDay(joined(), seven, 1, "a", noon - 1000);
    const plan = planJourneyReminders(state, noon);
    expect(plan[0].at.getDate()).toBe(13);
    expect(plan).toHaveLength(6);
  });
  it("sends nothing when paused, finished or never turned on", () => {
    expect(planJourneyReminders(pause(joined(), seven.slug, noon), noon)).toEqual([]);
    expect(planJourneyReminders(join(emptyJourneys(), seven, 1000), noon)).toEqual([]);
    let state = joined();
    for (let day = 1; day <= 7; day++) state = keepDay(state, seven, day, `n${day}`, 2000);
    expect(planJourneyReminders(state, noon)).toEqual([]);
  });
  it("never lands in the quiet hours, whatever was stored", () => {
    expect(allowedClock({ hour: 3, minute: 15 })).toEqual({ hour: 7, minute: 0 });
    expect(allowedClock({ hour: 23, minute: 30 })).toEqual({ hour: 21, minute: 0 });
    expect(planJourneyReminders(joined({ hour: 2, minute: 0 }), noon).every((row) => row.at.getHours() === 7)).toBe(true);
  });
  it("tells someone once, on the morning it opens", () => {
    const state = { ...emptyJourneys(), tell: [seven.slug] };
    const plan = planJourneyReminders(state, at("2027-01-02T12:00:00Z"));
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({ body: OPENING_WORDS });
    expect(plan[0].at.getHours()).toBe(9);
    expect(plan[0].at.getTime()).toBeGreaterThanOrEqual(journeyWindow(seven, 0, null).opensAt!);
    expect(planJourneyReminders(state, at("2027-01-12T12:00:00Z"))).toEqual([]);
  });
});

describe("links", () => {
  it("finds every event, forgives small slips and refuses the rest", () => {
    for (const row of JOURNEYS) expect(findJourney(row.slug)).toBe(row);
    expect(findJourney("7-Days-Of-Quran/")).toBe(seven);
    expect(findJourney([SEVEN_DAYS_SLUG])).toBe(seven);
    for (const bad of ["", "7-days", "../settings", "__proto__", undefined, 7]) expect(findJourney(bad)).toBeNull();
  });
  it("carries an event link through setup, once", async () => {
    await keepPendingEvent("/events/7-days-of-quran");
    expect(await takePendingEvent()).toBe("/events/7-days-of-quran");
    expect(await takePendingEvent()).toBeNull();
  });
  it("carries nothing else, and forgets after a week", async () => {
    for (const path of ["/", "/settings/account", "/events/unknown", "/events/7-days-of-quran/../../login"]) await keepPendingEvent(path);
    expect(await takePendingEvent()).toBeNull();
    await keepPendingEvent("/events/gentle-return", 1000);
    expect(await takePendingEvent(1000 + 8 * 86_400_000)).toBeNull();
  });
});

it("ignores a pretend date outside a development build", () => {
  expect(developmentClock(false, 5)).toBeNull();
  expect(developmentClock(true, 5)).toBe(5);
});
