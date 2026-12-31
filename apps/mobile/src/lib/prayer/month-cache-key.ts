import type { MobilePrayerLocationPrefs } from "../mobile-prayer-prefs";
import { cacheKeyForMonth } from "./calendar-month";

export function monthPrefsFingerprint(stored: MobilePrayerLocationPrefs | null): string {
  if (!stored) return "none";
  return [
    stored.locationMode,
    stored.latitude ?? "",
    stored.longitude ?? "",
    stored.city,
    stored.country,
    stored.region ?? "",
    stored.method,
    stored.school,
    stored.adjustment ?? "",
    stored.timeZone ?? "",
  ].join("|");
}

export function monthCacheKey(stored: MobilePrayerLocationPrefs | null, year: number, month: number): string {
  return cacheKeyForMonth({
    year,
    month,
    location: monthPrefsFingerprint(stored),
    method: stored?.method ?? 2,
    school: stored?.school ?? 0,
    adjustment: stored?.adjustment,
    timeZone: stored?.timeZone,
  });
}
