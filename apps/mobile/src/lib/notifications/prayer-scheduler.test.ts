import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PrayerTodayPayload } from "../../api/types";
import { rescheduleLocalPrayerNotifications } from "./prayer-scheduler";

type Row = { identifier: string; content: { title: string; data: Record<string, unknown> }; trigger: { date: Date } };
const phone = vi.hoisted(() => ({ rows: [] as unknown[], id: 0 }));
const net = vi.hoisted(() => ({ fail: false, months: [] as string[], heldAtFetch: -1 }));

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));
vi.mock("expo-notifications", () => ({
  AndroidImportance: {},
  AndroidNotificationVisibility: {},
  SchedulableTriggerInputTypes: { DATE: "date" },
  getAllScheduledNotificationsAsync: async () => [...phone.rows],
  cancelScheduledNotificationAsync: async (id: string) => {
    phone.rows = (phone.rows as Row[]).filter((r) => r.identifier !== id);
  },
  scheduleNotificationAsync: async (row: object) => {
    phone.rows.push({ ...row, identifier: String(++phone.id) });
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
};

function rebuild(date: string) {
  const today = {
    ok: true,
    gregorianDateReadable: readable(date),
    timezone: "America/Los_Angeles",
    timings: CLOCK,
    timingsIso: isoTimes(date),
  } as unknown as PrayerTodayPayload;
  return rescheduleLocalPrayerNotifications({ today, prefs, reminder: reminder as never, permissionGranted: true });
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
    net.fail = false;
    net.months = [];
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("covers today and the next two days", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    await rebuild("2027-01-12");
    expect(scheduled()).toHaveLength(13);
    expect(days()).toEqual(["2027-01-12", "2027-01-13", "2027-01-14"]);
    expect(net.months).toEqual(["2027-1"]);
  });

  it("carries on into the next month and year", async () => {
    vi.setSystemTime(new Date("2027-01-31T12:00:00-08:00"));
    await rebuild("2027-01-31");
    expect(days()).toEqual(["2027-01-31", "2027-02-01", "2027-02-02"]);
    vi.setSystemTime(new Date("2027-12-30T12:00:00-08:00"));
    net.months = [];
    await rebuild("2027-12-30");
    expect(days()).toEqual(["2027-12-30", "2027-12-31", "2028-01-01"]);
    expect(net.months).toEqual(["2027-12", "2028-1"]);
  });

  it("does not rely on the phone parsing dates such as '13 Jan 2027'", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    const parse = Date.parse;
    vi.spyOn(Date, "parse").mockImplementation((s) => (/^\d{2} [A-Z]/.test(s) ? NaN : parse(s)));
    await rebuild("2027-01-12");
    expect(days()).toHaveLength(3);
  });

  it("does not double reminders when refreshes overlap", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    await Promise.all([rebuild("2027-01-12"), rebuild("2027-01-12"), rebuild("2027-01-12")]);
    expect(scheduled()).toHaveLength(13);
    expect(new Set(scheduled()).size).toBe(13);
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

  it("keeps the old reminders until the new times arrive, and today's when offline", async () => {
    vi.setSystemTime(new Date("2027-01-12T12:00:00-08:00"));
    await rebuild("2027-01-12");
    net.fail = true;
    await rebuild("2027-01-12");
    expect(net.heldAtFetch).toBe(13);
    expect(days()).toEqual(["2027-01-12"]);
  });
});
