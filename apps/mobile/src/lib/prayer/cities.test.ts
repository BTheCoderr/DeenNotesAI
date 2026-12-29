import { beforeEach, expect, test, vi } from "vitest";

import { readMobilePrayerLocationPrefs, writeMobilePrayerLocationPrefs } from "../mobile-prayer-prefs";
import { filterCities, PRAYER_CITIES, sameCity, savePrayerCity, typedCity } from "./cities";
import { CALCULATION_METHOD_OPTIONS } from "./prayer-methods";

const store = new Map<string, string>();
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => void store.set(k, v),
  },
}));

beforeEach(() => store.clear());

test("every listed city has a real zone and a supported method", () => {
  for (const row of PRAYER_CITIES) {
    expect(() => new Intl.DateTimeFormat("en", { timeZone: row.timeZone })).not.toThrow();
    expect(CALCULATION_METHOD_OPTIONS.some((m) => m.id === row.method)).toBe(true);
  }
});

test("search matches city or country, and a typed place needs both", () => {
  expect(filterCities("lond").map((c) => c.city)).toEqual(["London"]);
  expect(filterCities("denver")).toEqual([]);
  expect(typedCity("Denver")).toBeNull();
  expect(typedCity("Denver, Colorado, United States")).toEqual({ city: "Denver", region: "Colorado", country: "United States" });
});

test("a new city drops the old place's coordinates and zone", async () => {
  await writeMobilePrayerLocationPrefs({ locationMode: "device", latitude: 1, longitude: 2, timeZone: "Asia/Dubai", region: "X" });
  await savePrayerCity(PRAYER_CITIES[8]!);
  const p = await readMobilePrayerLocationPrefs();
  expect(p).toMatchObject({ locationMode: "manual", city: "London", timeZone: "Europe/London", region: "" });
  expect(p?.latitude).toBeCloseTo(51.5, 1);
  await savePrayerCity({ city: "Denver", country: "United States" });
  expect((await readMobilePrayerLocationPrefs())?.latitude).toBeUndefined();
  expect(sameCity(p, PRAYER_CITIES[8]!)).toBe(true);
});

test("the method follows the first city only", async () => {
  await savePrayerCity(PRAYER_CITIES[11]!);
  expect((await readMobilePrayerLocationPrefs())?.method).toBe(5);
  await writeMobilePrayerLocationPrefs({ method: 15 });
  await savePrayerCity(PRAYER_CITIES[0]!);
  expect((await readMobilePrayerLocationPrefs())?.method).toBe(15);
});
