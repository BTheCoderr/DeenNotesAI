import type { MobilePrayerLocationPrefs } from "../lib/mobile-prayer-prefs";

/** True when the person chose a city or granted device coordinates for prayer. */
export function isPrayerLocationConfigured(
  prefs: MobilePrayerLocationPrefs | null | undefined,
): boolean {
  if (!prefs) return false;
  if (
    prefs.locationMode === "device" &&
    typeof prefs.latitude === "number" &&
    typeof prefs.longitude === "number" &&
    Number.isFinite(prefs.latitude) &&
    Number.isFinite(prefs.longitude)
  ) {
    return true;
  }
  return Boolean(prefs.city?.trim() && prefs.country?.trim());
}