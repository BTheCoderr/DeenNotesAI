import { describe, expect, it } from "vitest";

import { resolveRamadanSeason } from "./season-engine";
import { ramadanCountdownFact } from "./share-countdown";

const HOUR = 3_600_000;
const start = Date.parse("2027-02-07T22:20:00Z");
const fajr = Date.parse("2027-02-08T10:40:00Z");
const at = (nowMs: number, hijriMonth = 7, ramadanDays = [{ hijriDay: 1, gregorianDate: "08 Feb 2027", fajrMs: fajr, maghribMs: fajr + 12 * HOUR }]) =>
  resolveRamadanSeason({ nowMs, hijriMonth, hijriDay: 20, hijriYear: 1448, ramadanDays, ramadanStartMs: start, todayFajrMs: null, todayMaghribMs: nowMs + HOUR, restMode: false });
const card = (nowMs: number, ...rest: [number?]) => ramadanCountdownFact(at(nowMs, ...rest), nowMs, "America/New_York");

describe("the Ramadan countdown card", () => {
  it("says the days left, the day it was counted, and that dates can differ", () => {
    const fact = card(start - 38 * 24 * HOUR - HOUR)!;
    expect(fact.title).toBe("38 days until Ramadan");
    expect(fact.note).toBe("Counted on December 31, 2026. The first fast is expected around 08 Feb 2027. Calculated dates can differ from local moon sighting. Follow your community when they differ.");
  });
  it("reads well at the end, and moves on to the first fast once Ramadan has begun", () => {
    expect(card(start - 25 * HOUR)?.title).toBe("1 day until Ramadan");
    expect(card(start - HOUR)?.title).toBe("Less than a day until Ramadan");
    expect(card(start + HOUR, 8)?.title).toBe("Less than a day until the first fast");
  });
  it("is not offered during Ramadan or when the date is not known", () => {
    expect(card(start + 48 * HOUR, 9)).toBeNull();
    const now = start - 48 * HOUR;
    expect(ramadanCountdownFact(at(now, 7, []), now)).toBeNull();
  });
});
