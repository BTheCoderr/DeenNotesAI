import { beforeEach, describe, expect, it, vi } from "vitest";

import { isPrayerLocationConfigured } from "../contracts/prayer-location";
import { readMobilePrayerLocationPrefs, writeMobilePrayerLocationPrefs } from "./mobile-prayer-prefs";
import { refreshStoredDeviceLocation } from "./prayer-location";
import { prayerTodayQueryFromPrefs } from "./prayer-query";

const store = vi.hoisted(() => new Map<string, string>());
const gps = vi.hoisted(() => ({ status: "granted" }));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => void store.set(k, v),
    removeItem: async (k: string) => void store.delete(k),
  },
}));
vi.mock("expo-location", () => ({
  PermissionStatus: { GRANTED: "granted" },
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: async () => ({ status: gps.status }),
  getCurrentPositionAsync: async () => ({ coords: { latitude: 34.05, longitude: -118.24 } }),
}));

describe("precise location without a saved city", () => {
  beforeEach(() => {
    store.clear();
    gps.status = "granted";
  });

  it("is still there when prayer times read it back", async () => {
    await refreshStoredDeviceLocation();
    const prefs = await readMobilePrayerLocationPrefs();
    expect(prefs?.locationMode).toBe("device");
    expect(isPrayerLocationConfigured(prefs)).toBe(true);
    expect(prayerTodayQueryFromPrefs(prefs)).toMatchObject({ latitude: 34.05, longitude: -118.24 });
  });

  it("asks for a location again after it is turned off", async () => {
    await refreshStoredDeviceLocation();
    await writeMobilePrayerLocationPrefs({ locationMode: "manual", latitude: undefined, longitude: undefined });
    expect(prayerTodayQueryFromPrefs(await readMobilePrayerLocationPrefs())).toBeNull();
  });

  it("has no location when permission is denied", async () => {
    gps.status = "denied";
    await refreshStoredDeviceLocation();
    expect(prayerTodayQueryFromPrefs(await readMobilePrayerLocationPrefs())).toBeNull();
  });

  it("keeps a calculation method chosen before the location", async () => {
    await writeMobilePrayerLocationPrefs({ method: 4 });
    await refreshStoredDeviceLocation();
    expect((await readMobilePrayerLocationPrefs())?.method).toBe(4);
  });

  it("still reads a saved city and moves older saved prefs forward", async () => {
    store.set(
      "deennotes.mobile.prayer.locationPrefs.v1",
      JSON.stringify({ city: "London", country: "United Kingdom", method: 3 }),
    );
    expect(await readMobilePrayerLocationPrefs()).toMatchObject({ locationMode: "manual", city: "London", method: 3 });
    expect(store.has("deennotes.mobile.prayer.locationPrefs.v2")).toBe(true);
  });
});
