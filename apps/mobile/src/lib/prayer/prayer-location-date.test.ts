import { describe, expect, it } from "vitest";

import {
  gregorianDateSegmentDdMmYyyy,
  tomorrowGregorianSegmentDdMmYyyy,
} from "./prayer-location-date";

describe("gregorianDateSegmentDdMmYyyy", () => {
  it("uses the location calendar day, not UTC", () => {
    // 2026-01-15 16:15 in Los Angeles (still Jan 15 local; UTC is Jan 16)
    const at = new Date("2026-01-16T00:15:00.000Z");
    expect(gregorianDateSegmentDdMmYyyy("America/Los_Angeles", at)).toBe("15-01-2026");
    expect(gregorianDateSegmentDdMmYyyy("UTC", at)).toBe("16-01-2026");
  });

  it("covers Providence, London and Dubai evening boundaries", () => {
    const eveningUtc = new Date("2026-06-15T22:30:00.000Z");
    expect(gregorianDateSegmentDdMmYyyy("America/New_York", eveningUtc)).toBe("15-06-2026");
    expect(gregorianDateSegmentDdMmYyyy("Europe/London", eveningUtc)).toBe("15-06-2026");
    expect(gregorianDateSegmentDdMmYyyy("Asia/Dubai", eveningUtc)).toBe("16-06-2026");
  });

  it("steps tomorrow within the same time zone across DST spring forward", () => {
    const beforeDst = new Date("2026-03-07T12:00:00.000Z");
    expect(tomorrowGregorianSegmentDdMmYyyy("America/New_York", beforeDst)).toBe("08-03-2026");
  });

  it("steps tomorrow near month end", () => {
    const eom = new Date("2026-01-31T20:00:00.000Z");
    expect(tomorrowGregorianSegmentDdMmYyyy("America/Los_Angeles", eom)).toBe("01-02-2026");
  });
});