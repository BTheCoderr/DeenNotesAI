import { describe, expect, it } from "vitest";

import { prayerArchEpochs } from "./prayer-arch-times";

describe("prayerArchEpochs", () => {
  it("returns five parseable epochs when ISO timings exist", () => {
    const ms = prayerArchEpochs({
      ok: true,
      locationLabel: "Test",
      gregorianDateReadable: "—",
      hijriLabel: "—",
      methodLabel: "—",
      schoolLabel: "—",
      timings: {
        Fajr: "05:00",
        Sunrise: "06:30",
        Dhuhr: "12:30",
        Asr: "15:45",
        Maghrib: "18:10",
        Isha: "19:30",
      },
      timingsIso: {
        Fajr: "2026-01-15T05:00:00-05:00",
        Dhuhr: "2026-01-15T12:30:00-05:00",
        Asr: "2026-01-15T15:45:00-05:00",
        Maghrib: "2026-01-15T18:10:00-05:00",
        Isha: "2026-01-15T19:30:00-05:00",
      },
      schedule: {
        currentPrayer: null,
        currentLabel: "",
        nextPrayer: "Maghrib",
        nextAtIso: null,
        nextAtEpochMs: null,
      },
    });
    expect(ms).toHaveLength(5);
    expect(ms.every((x) => Number.isFinite(x))).toBe(true);
  });
});