import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, string>());
const gps = vi.hoisted(() => ({ status: "granted", spot: { latitude: 40.7, longitude: -74 }, asked: 0 }));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: async (k: string) => store.get(k) ?? null, setItem: async (k: string, v: string) => void store.set(k, v) },
}));
vi.mock("expo-location", () => ({
  PermissionStatus: { GRANTED: "granted" },
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: async () => ({ status: gps.status }),
  requestForegroundPermissionsAsync: async () => (gps.asked++, { status: gps.status }),
  getLastKnownPositionAsync: async () => ({ coords: gps.spot }),
}));

import { readMobilePrayerLocationPrefs, writeMobilePrayerLocationPrefs } from "./mobile-prayer-prefs";
import { followTravel, kmBetween } from "./prayer-location";
import { prayerDataMarkSynced, prayerDataShouldInvalidate } from "./prayer-stale";
import { sameClockAsPhone } from "./prayer/live-day";

const HOUR = 3_600_000;
let at = 10 * HOUR;

describe("travelling", () => {
  beforeEach(async () => {
    store.clear();
    gps.status = "granted";
    gps.asked = 0;
    at += HOUR;
    await writeMobilePrayerLocationPrefs({ locationMode: "device", latitude: 34, longitude: -118, timeZone: "America/Los_Angeles", method: 3 });
  });
  it("follows someone who uses their location, keeps their method and drops the old time zone", async () => {
    expect(await followTravel(at)).toBe(true);
    expect(await readMobilePrayerLocationPrefs()).toMatchObject({ latitude: 40.7, longitude: -74, timeZone: "", method: 3 });
    expect(gps.asked).toBe(0);
  });
  it("leaves a chosen city, a refused permission and a short trip alone", async () => {
    gps.status = "denied";
    expect(await followTravel(at)).toBe(false);
    gps.status = "granted";
    await writeMobilePrayerLocationPrefs({ locationMode: "manual", city: "Leeds", country: "UK" });
    expect(await followTravel(at + HOUR)).toBe(false);
    await writeMobilePrayerLocationPrefs({ locationMode: "device", latitude: 40.71, longitude: -74.01 });
    at += 2 * HOUR;
    expect(await followTravel(at)).toBe(false);
    expect(gps.asked).toBe(0);
  });
  it("asks for the times again after the place or method changes", async () => {
    const prefs = (await readMobilePrayerLocationPrefs())!;
    await prayerDataMarkSynced(prefs);
    expect(await prayerDataShouldInvalidate(prefs)).toBe(false);
    expect(await prayerDataShouldInvalidate({ ...prefs, method: 4 })).toBe(true);
    expect(await prayerDataShouldInvalidate({ ...prefs, latitude: 1 })).toBe(true);
  });
  it("measures distance and notices a different clock", () => {
    expect(Math.round(kmBetween(34, -118, 40.7, -74) / 100)).toBe(39);
    const phone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(sameClockAsPhone(Date.now(), phone)).toBe(true);
    expect(sameClockAsPhone(Date.now(), "Asia/Kathmandu")).toBe(false);
    expect(sameClockAsPhone(Date.now(), "Not/AZone")).toBe(true);
  });
});
