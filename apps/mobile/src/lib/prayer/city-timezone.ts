/** IANA zones for manual cities and prayer-location resolution (aligned with approved prototype). */
export const PRAYER_CITY_ZONES: readonly (readonly [string, string, string])[] = [
  ["Providence", "United States", "America/New_York"],
  ["Los Angeles", "United States", "America/Los_Angeles"],
  ["London", "United Kingdom", "Europe/London"],
  ["Dubai", "United Arab Emirates", "Asia/Dubai"],
  ["New York", "United States", "America/New_York"],
  ["Chicago", "United States", "America/Chicago"],
  ["Toronto", "Canada", "America/Toronto"],
  ["Paris", "France", "Europe/Paris"],
  ["Karachi", "Pakistan", "Asia/Karachi"],
] as const;

function normalizeCity(s: string): string {
  return s.trim().toLowerCase();
}

export function ianaTimeZoneForCityCountry(city: string, country: string): string | null {
  const c = normalizeCity(city);
  const co = country.trim().toLowerCase();
  for (const row of PRAYER_CITY_ZONES) {
    if (normalizeCity(row[0]) === c && row[1].toLowerCase() === co) return row[2];
  }
  if (co === "united states" || co === "us" || co === "usa") {
    if (c.includes("los angeles") || c.includes("san francisco")) return "America/Los_Angeles";
    if (c.includes("chicago")) return "America/Chicago";
    return "America/New_York";
  }
  if (co === "united kingdom" || co === "uk" || co === "gb") return "Europe/London";
  if (co === "united arab emirates" || co === "uae") return "Asia/Dubai";
  return null;
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function resolvePrayerTimeZone(input: {
  city?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  storedTimeZone?: string | null;
  preferDevice?: boolean;
}): string {
  const stored = input.storedTimeZone?.trim();
  if (stored) return stored;
  if (input.city && input.country) {
    const mapped = ianaTimeZoneForCityCountry(input.city, input.country);
    if (mapped) return mapped;
  }
  if (
    input.preferDevice ||
    (typeof input.latitude === "number" && typeof input.longitude === "number")
  ) {
    return deviceTimeZone();
  }
  return deviceTimeZone();
}