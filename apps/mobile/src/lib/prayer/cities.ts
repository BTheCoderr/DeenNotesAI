import { writeMobilePrayerLocationPrefs, readMobilePrayerLocationPrefs } from "../mobile-prayer-prefs";

export type PrayerCity = { city: string; country: string; region?: string; timeZone?: string; method?: number; latitude?: number; longitude?: number };

/** Shown before anyone types. Method ids are AlAdhan's, the convention most used in that place. */
export const PRAYER_CITIES: readonly (PrayerCity & { latitude: number; longitude: number })[] = [
  { city: "New York", country: "United States", timeZone: "America/New_York", method: 2, latitude: 40.7128, longitude: -74.006 },
  { city: "Los Angeles", country: "United States", timeZone: "America/Los_Angeles", method: 2, latitude: 34.0522, longitude: -118.2437 },
  { city: "Chicago", country: "United States", timeZone: "America/Chicago", method: 2, latitude: 41.8781, longitude: -87.6298 },
  { city: "Houston", country: "United States", timeZone: "America/Chicago", method: 2, latitude: 29.7604, longitude: -95.3698 },
  { city: "Atlanta", country: "United States", timeZone: "America/New_York", method: 2, latitude: 33.749, longitude: -84.388 },
  { city: "Philadelphia", country: "United States", timeZone: "America/New_York", method: 2, latitude: 39.9526, longitude: -75.1652 },
  { city: "Providence", country: "United States", timeZone: "America/New_York", method: 2, latitude: 41.824, longitude: -71.4128 },
  { city: "Toronto", country: "Canada", timeZone: "America/Toronto", method: 2, latitude: 43.6532, longitude: -79.3832 },
  { city: "London", country: "United Kingdom", timeZone: "Europe/London", method: 3, latitude: 51.5074, longitude: -0.1278 },
  { city: "Paris", country: "France", timeZone: "Europe/Paris", method: 3, latitude: 48.8566, longitude: 2.3522 },
  { city: "Istanbul", country: "Turkey", timeZone: "Europe/Istanbul", method: 13, latitude: 41.0082, longitude: 28.9784 },
  { city: "Cairo", country: "Egypt", timeZone: "Africa/Cairo", method: 5, latitude: 30.0444, longitude: 31.2357 },
  { city: "Lagos", country: "Nigeria", timeZone: "Africa/Lagos", method: 3, latitude: 6.5244, longitude: 3.3792 },
  { city: "Makkah", country: "Saudi Arabia", timeZone: "Asia/Riyadh", method: 4, latitude: 21.3891, longitude: 39.8579 },
  { city: "Dubai", country: "United Arab Emirates", timeZone: "Asia/Dubai", method: 16, latitude: 25.2048, longitude: 55.2708 },
  { city: "Karachi", country: "Pakistan", timeZone: "Asia/Karachi", method: 1, latitude: 24.8607, longitude: 67.0011 },
  { city: "Kuala Lumpur", country: "Malaysia", timeZone: "Asia/Kuala_Lumpur", method: 3, latitude: 3.139, longitude: 101.6869 },
  { city: "Jakarta", country: "Indonesia", timeZone: "Asia/Jakarta", method: 3, latitude: -6.2088, longitude: 106.8456 },
];

export function filterCities(query: string): PrayerCity[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...PRAYER_CITIES];
  return PRAYER_CITIES.filter((c) => `${c.city}, ${c.country}`.toLowerCase().includes(q));
}

/** "Denver, United States" typed in full works without any lookup. */
export function typedCity(query: string): PrayerCity | null {
  const parts = query.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const country = parts[parts.length - 1]!;
  if (country.length < 2) return null;
  return { city: parts[0]!, country, region: parts.length > 2 ? parts[1] : undefined };
}

export function sameCity(a: Pick<PrayerCity, "city" | "country"> | null, b: Pick<PrayerCity, "city" | "country">): boolean {
  return Boolean(a) && a!.city.trim().toLowerCase() === b.city.toLowerCase() && a!.country.trim().toLowerCase() === b.country.toLowerCase();
}

/**
 * Saves a chosen city. The old place's coordinates, region and time zone never carry over.
 * The calculation method follows the city only the first time, so a method someone picked stays theirs.
 */
export async function savePrayerCity(next: PrayerCity): Promise<void> {
  const prev = await readMobilePrayerLocationPrefs();
  const first = !prev?.city.trim() && prev?.latitude === undefined;
  await writeMobilePrayerLocationPrefs({
    locationMode: "manual",
    // The city's own centre, for the Qibla. Prayer times still go by the city's name.
    latitude: next.latitude,
    longitude: next.longitude,
    city: next.city,
    country: next.country,
    region: next.region ?? "",
    timeZone: next.timeZone ?? "",
    ...(first && next.method !== undefined ? { method: next.method } : {}),
  });
}
