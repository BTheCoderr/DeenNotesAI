import type { PrayerTodayQuery } from "../api/prayer";
import { isPrayerLocationConfigured } from "../contracts/prayer-location";

import type { MobilePrayerLocationPrefs } from "./mobile-prayer-prefs";

export function prayerTodayQueryFromPrefs(
  prefs: MobilePrayerLocationPrefs | null,
): PrayerTodayQuery | null {
  if (!isPrayerLocationConfigured(prefs)) return null;

  const method = prefs?.method ?? 2;
  const school: 0 | 1 = prefs?.school === 1 ? 1 : 0;
  const adjustment =
    typeof prefs?.adjustment === "number" ? prefs.adjustment : undefined;
  const timeZone = prefs?.timeZone?.trim() || undefined;

  const base = { method, school, adjustment, timeZone };
  const mode = prefs?.locationMode ?? "manual";
  const lat = prefs?.latitude;
  const lng = prefs?.longitude;

  if (
    mode === "device" &&
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  ) {
    return { ...base, latitude: lat, longitude: lng };
  }

  return {
    ...base,
    city: prefs!.city.trim(),
    country: prefs!.country.trim(),
    region: prefs?.region?.trim() || undefined,
  };
}