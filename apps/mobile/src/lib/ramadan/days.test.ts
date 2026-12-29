import { describe, expect, it } from "vitest";

import { ramadanDaysFromCalendar } from "./days";

describe("ramadan day mapping", () => {
  it("keeps local prayer timestamps and drops days without a Hijri day", () => {
    const days = ramadanDaysFromCalendar([
      {
        gregorianReadable: "18 Mar 2026",
        hijriLabel: "1 Ramadan 1447",
        hijriDay: 1,
        timings: { Fajr: "05:00", Sunrise: "06:00", Dhuhr: "12:00", Asr: "15:00", Maghrib: "18:00", Isha: "19:00" },
        timingsIso: { Fajr: "2026-03-18T05:00:00+03:00", Maghrib: "2026-03-18T18:00:00+03:00" },
      },
      {
        gregorianReadable: "unknown",
        hijriLabel: "—",
        timings: { Fajr: "05:00", Sunrise: "06:00", Dhuhr: "12:00", Asr: "15:00", Maghrib: "18:00", Isha: "19:00" },
      },
    ]);
    expect(days).toHaveLength(1);
    expect(days[0]?.fajrMs).toBe(Date.parse("2026-03-18T05:00:00+03:00"));
    expect(days[0]?.maghribMs).toBe(Date.parse("2026-03-18T18:00:00+03:00"));
  });
});
