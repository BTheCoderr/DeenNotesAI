import type { PrayerCalendarDayDto } from "../../api/types";

import type { RamadanDayTimes } from "./season-engine";

function epoch(iso: string | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

/** Map validated Hijri calendar days to local prayer timestamps. Does not invent missing times. */
export function ramadanDaysFromCalendar(days: PrayerCalendarDayDto[] | undefined): RamadanDayTimes[] {
  if (!days?.length) return [];
  return days
    .filter((day) => typeof day.hijriDay === "number" && day.hijriDay >= 1)
    .map((day) => ({
      hijriDay: day.hijriDay as number,
      gregorianDate: day.gregorianReadable,
      fajrMs: epoch(day.timingsIso?.Fajr),
      maghribMs: epoch(day.timingsIso?.Maghrib),
    }));
}

export function epochFromIso(iso: string | undefined): number | null {
  return epoch(iso);
}
