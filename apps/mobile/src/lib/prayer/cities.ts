import { writeMobilePrayerLocationPrefs, readMobilePrayerLocationPrefs } from "../mobile-prayer-prefs";

export type PrayerCity = { city: string; country: string; region?: string; timeZone?: string; method?: number };

/** Shown before anyone types. Method ids are AlAdhan's, the convention most used in that place. */
export const PRAYER_CITIES: readonly PrayerCity[] = [
  { city: "New York", country: "United States", timeZone: "America/New_York", method: 2 },
  { city: "Los Angeles", country: "United States", timeZone: "America/Los_Angeles", method: 2 },
  { city: "Chicago", country: "United States", timeZone: "America/Chicago", method: 2 },
  { city: "Houston", country: "United States", timeZone: "America/Chicago", method: 2 },
  { city: "Atlanta", country: "United States", timeZone: "America/New_York", method: 2 },
  { city: "Philadelphia", country: "United States", timeZone: "America/New_York", method: 2 },
  { city: "Providence", country: "United States", timeZone: "America/New_York", method: 2 },
  { city: "Toronto", country: "Canada", timeZone: "America/Toronto", method: 2 },
  { city: "London", country: "United Kingdom", timeZone: "Europe/London", method: 3 },
  { city: "Paris", country: "France", timeZone: "Europe/Paris", method: 3 },
  { city: "Istanbul", country: "Turkey", timeZone: "Europe/Istanbul", method: 13 },
  { city: "Cairo", country: "Egypt", timeZone: "Africa/Cairo", method: 5 },
  { city: "Lagos", country: "Nigeria", timeZone: "Africa/Lagos", method: 3 },
  { city: "Makkah", country: "Saudi Arabia", timeZone: "Asia/Riyadh", method: 4 },
  { city: "Dubai", country: "United Arab Emirates", timeZone: "Asia/Dubai", method: 16 },
  { city: "Karachi", country: "Pakistan", timeZone: "Asia/Karachi", method: 1 },
  { city: "Kuala Lumpur", country: "Malaysia", timeZone: "Asia/Kuala_Lumpur", method: 3 },
  { city: "Jakarta", country: "Indonesia", timeZone: "Asia/Jakarta", method: 3 },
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
    latitude: undefined,
    longitude: undefined,
    city: next.city,
    country: next.country,
    region: next.region ?? "",
    timeZone: next.timeZone ?? "",
    ...(first && next.method !== undefined ? { method: next.method } : {}),
  });
}
