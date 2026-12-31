import * as Location from "expo-location";

import type { MobilePrayerLocationPrefs } from "./mobile-prayer-prefs";
import {
  readMobilePrayerLocationPrefs,
  writeMobilePrayerLocationPrefs,
} from "./mobile-prayer-prefs";

function defaultPrefs(): MobilePrayerLocationPrefs {
  return {
    locationMode: "manual",
    city: "",
    country: "",
    method: 2,
    school: 0,
  };
}

/** Foreground permission only; no background tracking. */
export async function requestForegroundLocationPermission(): Promise<Location.PermissionStatus> {
  const r = await Location.requestForegroundPermissionsAsync();
  return r.status;
}

export async function getForegroundPermissionStatus(): Promise<Location.PermissionStatus> {
  const r = await Location.getForegroundPermissionsAsync();
  return r.status;
}

/**
 * Reads device coordinates when permission is granted; returns null otherwise.
 */
export async function fetchDeviceCoordinates(): Promise<{
  latitude: number;
  longitude: number;
} | null> {
  const { status } = await Location.getForegroundPermissionsAsync();
  if (status !== Location.PermissionStatus.GRANTED) return null;
  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return {
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
  };
}

/**
 * Gentle flow: request permission → fetch coords → persist for device mode.
 * If denied, clear coordinates and keep manual city/country for queries.
 */
export async function refreshStoredDeviceLocation(): Promise<{
  prefs: MobilePrayerLocationPrefs;
  permission: Location.PermissionStatus;
}> {
  const prev = (await readMobilePrayerLocationPrefs()) ?? defaultPrefs();

  const status = await requestForegroundLocationPermission();
  if (status !== Location.PermissionStatus.GRANTED) {
    const prefs: MobilePrayerLocationPrefs = {
      ...prev,
      locationMode: "manual",
      latitude: undefined,
      longitude: undefined,
    };
    await writeMobilePrayerLocationPrefs(prefs);
    return { prefs, permission: status };
  }

  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  const prefs: MobilePrayerLocationPrefs = {
    ...prev,
    locationMode: "device",
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
  };
  await writeMobilePrayerLocationPrefs(prefs);
  return { prefs, permission: status };
}

const FAR_KM = 25;
let lastLook = 0;

/**
 * For someone who chose "use my location" and has since travelled. Never asks for permission and never runs in the
 * background. Resolves true when the saved place moved, so times and reminders are worked out again.
 */
export async function followTravel(now = Date.now()): Promise<boolean> {
  if (now - lastLook < 15 * 60_000) return false;
  const prefs = await readMobilePrayerLocationPrefs();
  if (prefs?.locationMode !== "device" || prefs.latitude == null || prefs.longitude == null) return false;
  lastLook = now;
  const { status } = await Location.getForegroundPermissionsAsync();
  if (status !== Location.PermissionStatus.GRANTED) return false;
  const spot = await Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000, requiredAccuracy: 5_000 });
  if (!spot || kmBetween(prefs.latitude, prefs.longitude, spot.coords.latitude, spot.coords.longitude) < FAR_KM) return false;
  // The old zone goes with the old place. The next answer brings the right one.
  await writeMobilePrayerLocationPrefs({ latitude: spot.coords.latitude, longitude: spot.coords.longitude, city: "", country: "", region: "", timeZone: "" });
  return true;
}

export function kmBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 12_742 * Math.asin(Math.min(1, Math.sqrt(a)));
}
