import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PrayerTodayPayload } from "../../api/types";
import { monthCacheKey } from "../prayer/month-cache-key";
import { remindersSetThrough, rescheduleLocalPrayerNotifications } from "./prayer-scheduler";

type Row = { identifier: string; content: { title: string; data: Record<string, unknown> }; trigger: { date: Date } };
const phone = vi.hoisted(() => ({ rows: [] as unknown[], id: 0 }));
const net = vi.hoisted(() => ({ fail: false, months: [] as string[], heldAtFetch: -1 }));

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));
const saved = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: async (k: string) => saved.get(k) ?? null, setItem: async (k: string, v: string) => void saved.set(k, v) },
}));
vi.mock("expo-notifications", () => ({
  AndroidImportance: {},
  AndroidNotificationVisibility: {},
  SchedulableTriggerInputTypes: { DATE: "date" },
  getAllScheduledNotificationsAsync: async () => [...phone.rows],
  cancelScheduledNotificationAsync: async (id: string) => {
    phone.rows = (phone.rows as Row[]).filter((r) => r.identifier !== id);
  },
  scheduleNotificationAsync: async (row: object) => {
    // Like a real phone: the same name replaces what was there.
    const identifier = (row as { identifier?: string }).identifier ?? String(++phone.id);
    phone.rows = [...(phone.rows as Row[]).filter((r) => r.identifier !== identifier), { ...row, identifier }];
  },
}));

// Sample clock times for the test, not real prayer times.
const CLOCK = { Fajr: "05:40", Sunrise: "06:55", Dhuhr: "11:55", Asr: "14:35", Maghrib: "16:52", Isha: "18:10" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const isoTimes = (date: string) =>
  Object.fromEntries(Object.entries(CLOCK).map(([k, v]) => [k, `${date}T${v}:00-08:00`]));
const readable = (date: string) => `${date.slice(8)} ${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;

vi.mock("../../api/prayer", () => ({
  getPrayerCalendarMonth: async ({ year, month }: { year: number; month: number }) => {
    net.months.push(`${year}-${month}`);
    net.heldAtFetch = phone.rows.length;
    await new Promise((r) => setTimeout(r, 5));
    if (net.fail) return { ok: false, error: "offline" };
    const days = Array.from({ length: new Date(Date.UTC(year, month, 0)).getUTCDate() }, (_, i) => {
      const date = `${year}-${String(month).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
      return { gregorianIso: date, gregorianReadable: readable(date), hijriLabel: "", timings: CLOCK, timingsIso: isoTimes(date) };
    });
    return { ok: true, locationLabel: "", year, month, days };
  },
}));

const prefs = { locationMode: "device" as const, latitude: 34, longitude: -118, city: "", country: "", method: 2, school: 0 as const };
const reminder = {
  leadMinutes: 0,
  prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
  jumuah: true,
  suhoor: false,
  iftar: false,
  sound: false,
};

function rebuild(date: string, changes: { reminder?: object; prefs?: object } = {}) {
  const today = {
    ok: true,
    gregorianDateReadable: readable(date),
    timezone: "America/Los_Angeles",
    timings: CLOCK,
    timingsIso: isoTimes(date),
  } as unknown as PrayerTodayPayload;
  return rescheduleLocalPrayerNotifications({ today, prefs: { ...prefs, ...changes.prefs }, reminder: { ...reminder, ...changes.reminder } as never, permissionGranted: true });
}
const scheduled = () =>
  (phone.rows as Row[]).map((r) => {
    const local = new Date(r.trigger.date.getTime() - 8 * 3_600_000).toISOString();
    return `${r.content.data.kind}:${r.content.data.prayer} ${local.slice(0, 16)}`;
  });
const days = () => [...new Set(scheduled().map((s) => s.split(" ")[1].slice(0, 10)))];

describe("prayer reminders", () => {
  beforeEach(() => {
    phone.rows = [];
    saved.clear();
    net.fail = false;
    net.months = [];
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("covers a whole week", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    await rebuild("2027-01-12");
    expect(scheduled()).toHaveLength(33);
    expect(days()).toEqual(["12", "13", "14", "15", "16", "17", "18"].map((d) => `2027-01-${d}`));
    expect(phone.rows.length).toBeLessThan(64);
    expect(await remindersSetThrough()).toBe("2027-01-18");
    expect(net.months).toEqual(["2027-1"]);
  });

  it("carries on into the next month and year", async () => {
    vi.setSystemTime(new Date("2027-01-31T12:00:00-08:00"));
    await rebuild("2027-01-31");
    expect(days().slice(0, 3)).toEqual(["2027-01-31", "2027-02-01", "2027-02-02"]);
    phone.rows = [];
    vi.setSystemTime(new Date("2027-12-30T12:00:00-08:00"));
    net.months = [];
    await rebuild("2027-12-30");
    expect(days().slice(0, 3)).toEqual(["2027-12-30", "2027-12-31", "2028-01-01"]);
    expect(net.months).toEqual(["2027-12", "2028-1"]);
  });

  it("does not rely on the phone parsing dates such as '13 Jan 2027'", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    const parse = Date.parse;
    vi.spyOn(Date, "parse").mockImplementation((s) => (/^\d{2} [A-Z]/.test(s) ? NaN : parse(s)));
    await rebuild("2027-01-12");
    expect(days()).toHaveLength(7);
  });

  it("does not double reminders when refreshes overlap", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    await Promise.all([rebuild("2027-01-12"), rebuild("2027-01-12"), rebuild("2027-01-12")]);
    expect(scheduled()).toHaveLength(33);
    expect(new Set(scheduled()).size).toBe(33);
  });

  it("uses the last request when settings change during a refresh", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    const first = rebuild("2027-01-12");
    await new Promise((r) => setTimeout(r, 1));
    const off = rescheduleLocalPrayerNotifications({
      today: {} as PrayerTodayPayload, prefs, reminder: reminder as never, permissionGranted: false,
    });
    await Promise.all([first, off]);
    expect(phone.rows).toHaveLength(0);
  });

  it("puts the Jumu'ah reminder on Friday", async () => {
    vi.setSystemTime(new Date("2027-01-14T12:00:00-08:00"));
    await rebuild("2027-01-14");
    expect(scheduled().filter((s) => s.startsWith("jumuah"))).toEqual(["jumuah:jumuah 2027-01-15T11:55"]);
  });

  it("sends one reminder at midday on Friday, and dhuhr when Jumu'ah is off", async () => {
    vi.setSystemTime(new Date("2027-01-14T12:00:00-08:00"));
    await rebuild("2027-01-14");
    expect(scheduled().filter((s) => s.endsWith("2027-01-15T11:55"))).toHaveLength(1);
    expect(scheduled().filter((s) => s.endsWith("2027-01-16T11:55"))).toHaveLength(1);
    phone.rows = [];
    await rebuild("2027-01-14", { reminder: { jumuah: false } });
    const friday = scheduled().filter((s) => s.endsWith("2027-01-15T11:55"));
    expect(friday).toHaveLength(1);
    expect(friday[0]).not.toContain("jumuah");
  });

  it("keeps the old reminders until the new times arrive, and the coming days when offline", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    await rebuild("2027-01-12");
    net.fail = true;
    await rebuild("2027-01-12");
    expect(net.heldAtFetch).toBe(33);
    expect(days()).toHaveLength(7);
    expect(new Set(scheduled()).size).toBe(33);
  });

  it("drops the coming days when offline after the place, method or choices changed", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    for (const changes of [{ prefs: { method: 3 } }, { prefs: { latitude: 40 } }, { reminder: { leadMinutes: 10 } }]) {
      net.fail = false;
      await rebuild("2027-01-12");
      net.fail = true;
      await rebuild("2027-01-12", changes);
      expect(days()).toEqual(["2027-01-12"]);
    }
  });

  it("offline, uses the month saved on this phone for the same place", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    net.fail = true;
    const month = { ok: true, year: 2027, month: 1, locationLabel: "", days: [{ gregorianIso: "2027-01-13", gregorianReadable: "", timings: CLOCK, timingsIso: isoTimes("2027-01-13") }] };
    saved.set(monthCacheKey(prefs, 2027, 1), JSON.stringify(month));
    await rebuild("2027-01-12");
    expect(days()).toEqual(["2027-01-12", "2027-01-13"]);
  });

  it("keeps each day's own offset when the clocks change", async () => {
    vi.setSystemTime(new Date("2027-03-13T12:00:00-08:00"));
    net.fail = true;
    const after = Object.fromEntries(Object.entries(CLOCK).map(([k, v]) => [k, `2027-03-14T${v}:00-07:00`]));
    const month = { ok: true, year: 2027, month: 3, locationLabel: "", days: [{ gregorianIso: "2027-03-14", gregorianReadable: "", timings: CLOCK, timingsIso: after }] };
    saved.set(monthCacheKey(prefs, 2027, 3), JSON.stringify(month));
    await rebuild("2027-03-13");
    const fajr = (phone.rows as Row[]).find((r) => r.content.data.prayer === "fajr" && r.content.data.date === "2027-03-14");
    expect(fajr?.trigger.date.toISOString()).toBe("2027-03-14T12:40:00.000Z");
  });

  it("is silent unless sound was chosen, and never uses an adhan", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    const sounds = () => new Set((phone.rows as { content: { sound: unknown } }[]).map((r) => r.content.sound));
    await rebuild("2027-01-12");
    expect(sounds()).toEqual(new Set([false]));
    await rebuild("2027-01-12", { reminder: { sound: true } });
    expect(sounds()).toEqual(new Set(["default"]));
  });
});
