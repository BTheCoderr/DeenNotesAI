import type { PrayerCalendarPayload, PrayerName, PrayerTodayPayload } from "../../api/types";
import { localYmd, toIsoDate } from "./calendar-month";
import { computePrayerSchedule } from "./timing-compute";

/** YYYY-MM-DD where the prayer times apply. */
export function dayKeyAt(ms: number, timeZone?: string): string {
  const { year, month, day } = localYmd(timeZone, new Date(ms));
  return toIsoDate(year, month, day);
}

export function shiftDay(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** The next prayer as of `now`, so a page left open moves on without a new download. */
export function withLiveSchedule(data: PrayerTodayPayload, now: number): PrayerTodayPayload {
  const at = data.schedule.nextAtEpochMs;
  if (at != null && at > now) return data;
  const schedule = computePrayerSchedule(data.timings, data.timingsIso, now, data.schedule.nextPrayer === "Fajr" ? data.schedule.nextAtIso : null);
  return { ...data, schedule };
}

/** True when these are another day's times, or the next prayer is unknown, and fresh ones are needed. */
export function needsFreshDay(data: PrayerTodayPayload, now: number): boolean {
  const fajr = Date.parse(data.timingsIso?.Fajr ?? "");
  if (Number.isFinite(fajr) && dayKeyAt(fajr, data.timezone) !== dayKeyAt(now, data.timezone)) return true;
  const next = withLiveSchedule(data, now).schedule.nextAtEpochMs;
  return next == null || next <= now;
}

/** Today's times from a month saved earlier, for when there is no connection. */
export function todayFromMonth(month: PrayerCalendarPayload, now: number, labels: { methodLabel: string; schoolLabel: string }, nextMonth?: PrayerCalendarPayload | null): PrayerTodayPayload | null {
  const today = dayKeyAt(now, month.timezone);
  const day = month.days.find((row) => row.gregorianIso === today);
  if (!day?.timingsIso?.Fajr) return null;
  const tomorrow = [...month.days, ...(nextMonth?.days ?? [])].find((row) => row.gregorianIso === shiftDay(today, 1));
  return {
    ok: true,
    locationLabel: month.locationLabel,
    gregorianDateReadable: day.gregorianReadable,
    hijriLabel: day.hijriLabel,
    hijriMonthNum: day.hijriMonthNum,
    hijriDay: day.hijriDay === undefined ? undefined : String(day.hijriDay),
    hijriYear: day.hijriYear,
    timezone: month.timezone,
    ...labels,
    timings: day.timings,
    timingsIso: day.timingsIso,
    schedule: computePrayerSchedule(day.timings, day.timingsIso, now, tomorrow?.timingsIso?.Fajr ?? null),
    isRamadanDay: day.hijriMonthNum === 9,
    ramadanDay: day.hijriMonthNum === 9 ? (day.hijriDay ?? null) : null,
  };
}

export const PRAYER_ROWS: readonly PrayerName[] = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];

/** Only the prayer that is really next. Tomorrow's Fajr must not light up today's. */
export function prayerRowState(name: PrayerName, epoch: number | null, now: number, next: { name: PrayerName; at: number | null } | null): "past" | "next" | "later" {
  if (epoch == null) return "later";
  if (next && next.name === name && next.at != null && Math.abs(next.at - epoch) < 12 * 3_600_000) return "next";
  return epoch <= now ? "past" : "later";
}

/** False when the phone's clock and the city's clock differ, which usually means someone has travelled. */
export function sameClockAsPhone(now: number, zone?: string): boolean {
  if (!zone) return true;
  const clock = (timeZone?: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", hour: "2-digit", minute: "2-digit", timeZone }).format(now);
  try {
    return clock(zone) === clock();
  } catch {
    return true;
  }
}
