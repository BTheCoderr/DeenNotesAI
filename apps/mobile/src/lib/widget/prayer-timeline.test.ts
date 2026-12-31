import { describe, expect, it } from "vitest";

import type { DayWindow } from "../prayer/upcoming-days";
import { prayerTimeline } from "./prayer-timeline";

// Sample clock times for the test, not real prayer times.
const CLOCK = { Fajr: "05:40", Sunrise: "06:55", Dhuhr: "11:55", Asr: "14:35", Maghrib: "16:52", Isha: "18:10" };
const day = (d: number): DayWindow => ({
  date: { year: 2027, month: 1, day: d },
  gregorianReadable: "",
  timings: CLOCK,
  timingsIso: Object.fromEntries(Object.entries(CLOCK).map(([k, v]) => [k, `2027-01-${d}T${v}:00-08:00`])),
});
const at = (d: number, clock: string) => Date.parse(`2027-01-${d}T${clock}:00-08:00`);
const opts = { place: "Los Angeles", timeZone: "America/Los_Angeles", hour12: true };

describe("the Home Screen widget", () => {
  it("turns to the next prayer at the moment each one begins", () => {
    const pages = prayerTimeline([day(12), day(13)], { ...opts, now: at(12, "12:00") });
    expect(pages.map((p) => p.props.next)).toEqual(["Asr", "Maghrib", "Isha", "Fajr", "Dhuhr", "Asr", "Maghrib", "Isha", ""]);
    expect(pages[0].date.getTime()).toBe(at(12, "12:00"));
    expect(pages[1].date.getTime()).toBe(at(12, "14:35"));
    expect(pages[0].props.time).toBe("2:35 PM");
  });

  it("shows tomorrow's five once Isha has begun, and marks only the next one", () => {
    const [page] = prayerTimeline([day(12), day(13)], { ...opts, now: at(12, "20:00") });
    expect(page.props.next).toBe("Fajr");
    expect(page.props.day.map((row) => row.name)).toEqual(["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"]);
    expect(page.props.day.filter((row) => row.next)).toEqual([{ name: "Fajr", time: "5:40 AM", next: true }]);
  });

  it("asks for new times when it runs out, and never leaves an old one up", () => {
    const pages = prayerTimeline([day(12)], { ...opts, now: at(12, "17:00") });
    expect(pages.at(-1)).toMatchObject({ date: new Date(at(12, "18:10")), props: { next: "", time: "", day: [], message: "Open DeenNotes for new prayer times" } });
    expect(prayerTimeline([day(12)], { ...opts, now: at(13, "09:00") })).toHaveLength(1);
    expect(prayerTimeline([], { ...opts, now: 0 })[0].props.next).toBe("");
  });

  it("writes times the way the person chose, at the prayer city", () => {
    expect(prayerTimeline([day(12)], { ...opts, hour12: false, now: at(12, "12:00") })[0].props.time).toBe("14:35");
    expect(prayerTimeline([day(12)], { ...opts, timeZone: "America/New_York", now: at(12, "12:00") })[0].props.time).toBe("5:35 PM");
  });
});
