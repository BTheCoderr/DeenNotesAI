import type { PrayerCalendarPayload, PrayerName, PrayerTodayPayload } from "../../api/types";
import { getPrayerCalendarMonth } from "../../api/prayer";

import type { MobilePrayerLocationPrefs } from "../mobile-prayer-prefs";
import { prayerTodayQueryFromPrefs } from "../prayer-query";

import { readMonthCache } from "./calendar-cache";
import { localYmd, parseIsoDate, toIsoDate, type CalendarYmd } from "./calendar-month";
import { monthCacheKey } from "./month-cache-key";
import { prayerTimingToEpochMs } from "./timing-compute";

export type DayWindow = {
  /** Calendar day at the prayer location. */
  date: CalendarYmd;
  gregorianReadable: string;
  hijriMonthNum?: number;
  timingsIso: Partial<Record<PrayerName, string>>;
  timings: Record<PrayerName, string>;
};

/** A week in all: at most 50 reminders, under the 64 an iPhone holds for one app. */
export const EXTRA_DAYS = 6;

/** The day today's times belong to, read from the times themselves so it never depends on the phone's zone. */
function payloadYmd(today: PrayerTodayPayload): CalendarYmd {
  const iso = today.timingsIso?.Dhuhr ?? today.timingsIso?.Fajr;
  return (iso ? parseIsoDate(iso.slice(0, 10)) : null) ?? localYmd(today.timezone);
}

export function addDays(from: CalendarYmd, days: number): CalendarYmd {
  const d = new Date(Date.UTC(from.year, from.month - 1, from.day + days, 12));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function buildDayWindows(today: PrayerTodayPayload, months: PrayerCalendarPayload[]): DayWindow[] {
  const first = payloadYmd(today);
  const out: DayWindow[] = [
    {
      date: first,
      gregorianReadable: today.gregorianDateReadable,
      hijriMonthNum: today.hijriMonthNum,
      timingsIso: today.timingsIso ?? {},
      timings: today.timings,
    },
  ];
  for (let i = 1; i <= EXTRA_DAYS; i++) {
    const date = addDays(first, i);
    const iso = toIsoDate(date.year, date.month, date.day);
    const row = months.flatMap((m) => m.days).find((d) => d.gregorianIso === iso);
    // Without full timestamps a later day would be scheduled as today.
    if (!row?.timingsIso) continue;
    out.push({
      date,
      gregorianReadable: row.gregorianReadable,
      hijriMonthNum: row.hijriMonthNum,
      timingsIso: row.timingsIso,
      timings: row.timings,
    });
  }
  return out;
}

export function prayerInstant(day: DayWindow, name: PrayerName): number | null {
  return prayerTimingToEpochMs(day.timingsIso[name], day.timings[name]);
}

/** Months that hold the days after today: usually one, two at a month end. */
async function fetchUpcomingMonths(
  prefs: MobilePrayerLocationPrefs | null,
  first: CalendarYmd,
): Promise<PrayerCalendarPayload[]> {
  const base = prayerTodayQueryFromPrefs(prefs);
  if (!base) return [];
  const wanted = new Map<string, CalendarYmd>();
  for (let i = 1; i <= EXTRA_DAYS; i++) {
    const d = addDays(first, i);
    wanted.set(`${d.year}-${d.month}`, d);
  }
  const results = await Promise.all(
    [...wanted.values()].map(async ({ year, month }) => {
      const fresh = await getPrayerCalendarMonth({ ...base, year, month }).catch(() => null);
      if (fresh?.ok) return fresh;
      // Offline: the month saved on this phone for exactly this place and these settings.
      return readMonthCache(monthCacheKey(prefs, year, month));
    }),
  );
  return results.filter((r): r is PrayerCalendarPayload => Boolean(r && r.ok && r.days?.length));
}

/** Today and up to six more days at the prayer location. Used by the reminders and by the widget. */
export async function upcomingDays(today: PrayerTodayPayload, prefs: MobilePrayerLocationPrefs | null): Promise<DayWindow[]> {
  return buildDayWindows(today, await fetchUpcomingMonths(prefs, payloadYmd(today)));
}
