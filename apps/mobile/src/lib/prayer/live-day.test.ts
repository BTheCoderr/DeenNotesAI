import { expect, test } from "vitest";

import type { PrayerCalendarPayload, PrayerTodayPayload } from "../../api/types";
import { needsFreshDay, PRAYER_ROWS, prayerRowState, shiftDay, todayFromMonth, withLiveSchedule } from "./live-day";

const zone = "America/New_York";
function day(iso: string, hijriDay: number) {
  const at = (clock: string) => `${iso}T${clock}:00-05:00`;
  const timings = { Fajr: "05:48", Sunrise: "07:18", Dhuhr: "11:58", Asr: "14:15", Maghrib: "16:35", Isha: "18:05" };
  return {
    gregorianReadable: iso,
    gregorianIso: iso,
    hijriLabel: `${hijriDay} Rajab 1448`,
    hijriMonthNum: 7,
    hijriDay,
    timings,
    timingsIso: Object.fromEntries(Object.entries(timings).map(([k, v]) => [k, at(v)])),
  };
}
const month: PrayerCalendarPayload = { ok: true, locationLabel: "New York", year: 2026, month: 12, timezone: zone, days: [day("2026-12-28", 18), day("2026-12-29", 19)] };
const labels = { methodLabel: "ISNA", schoolLabel: "Standard" };
const at = (iso: string) => Date.parse(iso);

test("a saved month gives today's six times and the next prayer without a connection", () => {
  const today = todayFromMonth(month, at("2026-12-28T13:00:00-05:00"), labels)!;
  expect(PRAYER_ROWS.every((name) => today.timings[name])).toBe(true);
  expect(today.schedule.nextPrayer).toBe("Asr");
  expect(todayFromMonth(month, at("2027-01-05T13:00:00-05:00"), labels)).toBeNull();
});

test("after Isha the next prayer is tomorrow's Fajr, and today's Fajr is not marked next", () => {
  const now = at("2026-12-28T20:00:00-05:00");
  const today = todayFromMonth(month, now, labels)!;
  expect(today.schedule.nextAtEpochMs).toBe(at("2026-12-29T05:48:00-05:00"));
  const next = { name: today.schedule.nextPrayer, at: today.schedule.nextAtEpochMs };
  expect(prayerRowState("Fajr", at("2026-12-28T05:48:00-05:00"), now, next)).toBe("past");
  expect(prayerRowState("Fajr", at("2026-12-29T05:48:00-05:00"), now, next)).toBe("next");
});

test("a page left open moves to the following prayer, and asks for a new day after midnight", () => {
  const early: PrayerTodayPayload = todayFromMonth(month, at("2026-12-28T13:00:00-05:00"), labels)!;
  expect(withLiveSchedule(early, at("2026-12-28T15:00:00-05:00")).schedule.nextPrayer).toBe("Maghrib");
  expect(needsFreshDay(early, at("2026-12-28T15:00:00-05:00"))).toBe(false);
  expect(needsFreshDay(early, at("2026-12-28T20:00:00-05:00"))).toBe(true);
  expect(needsFreshDay(early, at("2026-12-29T00:10:00-05:00"))).toBe(true);
});

test("days move across months and years", () => {
  expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
  expect(shiftDay("2027-03-01", -1)).toBe("2027-02-28");
});
