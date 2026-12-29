import { describe, expect, it } from "vitest";

import {
  dayForIso,
  firstDayToShow,
  cacheKeyForMonth,
  daysInMonth,
  formatMonthHeading,
  isLeapYear,
  localYmd,
  monthGrid,
  occasionsForDay,
  shiftMonth,
  shouldAcceptMonthResponse,
  toIsoDate,
} from "./calendar-month";
import { friendlyPrayerLocationLabel } from "./friendly-location";
import { formatPrayerClock } from "./prayer-display";

describe("prayer calendar month", () => {
  it("shows 28 December 2026 on the December grid", () => {
    const grid = monthGrid(2026, 12);
    const cell = grid.find((item) => item.inMonth && item.day === 28);
    expect(cell?.iso).toBe("2026-12-28");
    expect(formatMonthHeading(2026, 12)).toBe("December 2026");
  });

  it("rolls December 31 into January 1", () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(toIsoDate(2026, 12, 31)).toBe("2026-12-31");
    expect(monthGrid(2027, 1).some((cell) => cell.inMonth && cell.iso === "2027-01-01")).toBe(true);
  });

  it("handles leap years and February lengths", () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(monthGrid(2024, 2).filter((cell) => cell.inMonth)).toHaveLength(29);
  });

  it("uses the location timezone for the local date and midnight rollover", () => {
    const late = new Date("2026-12-28T04:30:00.000Z");
    expect(localYmd("America/New_York", late)).toEqual({ year: 2026, month: 12, day: 27 });
    expect(localYmd("Pacific/Auckland", late)).toEqual({ year: 2026, month: 12, day: 28 });
    const afterMidnightNy = new Date("2026-12-28T05:10:00.000Z");
    expect(localYmd("America/New_York", afterMidnightNy).day).toBe(28);
  });

  it("keeps local dates across a DST transition", () => {
    const before = new Date("2026-03-08T06:30:00.000Z");
    const after = new Date("2026-03-08T07:30:00.000Z");
    expect(localYmd("America/New_York", before).day).toBe(8);
    expect(localYmd("America/New_York", after).day).toBe(8);
  });

  it("marks Friday and estimated Hijri occasions without Gregorian hardcoding", () => {
    expect(occasionsForDay({ weekday: 5 }).some((item) => item.id === "friday")).toBe(true);
    expect(occasionsForDay({ hijriMonth: 9, hijriDay: 1, weekday: 1 })[0]?.estimated).toBe(true);
    expect(occasionsForDay({ hijriMonth: 10, hijriDay: 1, weekday: 2 }).some((item) => item.id === "eid-fitr")).toBe(true);
    expect(occasionsForDay({ hijriMonth: 1, hijriDay: 10, weekday: 3 }).some((item) => item.id === "ashura")).toBe(true);
  });

  it("ignores stale month responses and keys caches by location and prefs", () => {
    expect(shouldAcceptMonthResponse({
      requestedYear: 2026,
      requestedMonth: 12,
      responseYear: 2026,
      responseMonth: 11,
      requestId: 2,
      latestRequestId: 2,
    })).toBe(false);
    expect(cacheKeyForMonth({
      year: 2026,
      month: 12,
      location: "device",
      method: 2,
      school: 0,
      adjustment: 1,
      timeZone: "America/New_York",
    })).toContain("2026:12");
  });

  it("returns to a selected future date without assuming a default city", () => {
    const future = monthGrid(2027, 1).find((cell) => cell.inMonth && cell.day === 15);
    expect(future?.iso).toBe("2027-01-15");
    expect(friendlyPrayerLocationLabel({ city: "Boston", region: "Massachusetts" })).toBe("Boston, Massachusetts");
    expect(friendlyPrayerLocationLabel({ fallback: "Approximate area (from coordinates)" })).toBe("Your selected location");
  });

  it("respects 12-hour and 24-hour clocks", () => {
    const epoch = Date.parse("2026-12-28T17:05:00.000Z");
    expect(formatPrayerClock(epoch, "UTC", true).period.length).toBeGreaterThan(0);
    expect(formatPrayerClock(epoch, "UTC", false).time).toContain("17");
  });
});

describe("moving between months", () => {
  const today = { year: 2026, month: 12, day: 29 };
  it("opens today in its own month and the first day elsewhere", () => {
    expect(firstDayToShow({ year: 2026, month: 12 }, today)).toBe("2026-12-29");
    expect(firstDayToShow({ year: 2027, month: 1 }, today)).toBe("2027-01-01");
  });
  it("never borrows a row that only shares the day number", () => {
    expect(dayForIso([{ gregorianIso: "2027-01-29" }], "2026-12-29")).toBeUndefined();
  });
});
