import * as Location from "expo-location";

import type { MobilePrayerLocationPrefs } from "./mobile-prayer-prefs";
import { readMobilePrayerLocationPrefs, writeMobilePrayerLocationPrefs } from "./mobile-prayer-prefs";
import { PRAYER_CITIES, sameCity } from "./prayer/cities";

export type QiblaPlace = { latitude: number; longitude: number; label: string };
export type QiblaPlaceResult = { place: QiblaPlace } | { place: null; /** Saved, but not found on the map. */ unresolved: string | null };

function fromPrefs(prefs: MobilePrayerLocationPrefs): QiblaPlace | null {
  const { latitude, longitude } = prefs;
  if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { latitude, longitude, label: prefs.locationMode === "device" ? "where you are" : prefs.city.trim() || "your city" };
}

/** Where to measure the Qibla from. A city saved by name alone is looked up once and remembered. Never guesses. */
export async function readQiblaPlace(): Promise<QiblaPlaceResult> {
  const prefs = await readMobilePrayerLocationPrefs();
  if (!prefs) return { place: null, unresolved: null };
  const saved = fromPrefs(prefs);
  if (saved) return { place: saved };
  const city = prefs.city.trim();
  if (!city) return { place: null, unresolved: null };

  const known = PRAYER_CITIES.find((row) => sameCity(prefs, row));
  let at: { latitude: number; longitude: number } | undefined = known;
  if (!at) {
    const name = [city, prefs.region?.trim(), prefs.country.trim()].filter(Boolean).join(", ");
    at = (await Location.geocodeAsync(name).catch(() => []))[0];
  }
  if (!at) return { place: null, unresolved: city };

  const now = await readMobilePrayerLocationPrefs();
  if (now && now.locationMode === "manual" && sameCity(now, { city: prefs.city, country: prefs.country })) {
    await writeMobilePrayerLocationPrefs({ latitude: at.latitude, longitude: at.longitude });
  }
  return { place: { latitude: at.latitude, longitude: at.longitude, label: city } };
}
