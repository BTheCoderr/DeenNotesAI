import { describe, expect, it } from "vitest";

import { prayerTodayQueryFromPrefs } from "./prayer-query";

describe("prayerTodayQueryFromPrefs", () => {
  it("returns null without a configured location", () => {
    expect(prayerTodayQueryFromPrefs(null)).toBeNull();
    expect(
      prayerTodayQueryFromPrefs({
        locationMode: "manual",
        city: "",
        country: "",
        method: 2,
        school: 0,
      }),
    ).toBeNull();
  });

  it("passes stored timezone for manual cities", () => {
    const q = prayerTodayQueryFromPrefs({
      locationMode: "manual",
      city: "London",
      country: "United Kingdom",
      timeZone: "Europe/London",
      method: 2,
      school: 0,
    });
    expect(q?.timeZone).toBe("Europe/London");
    expect(q?.city).toBe("London");
  });
});