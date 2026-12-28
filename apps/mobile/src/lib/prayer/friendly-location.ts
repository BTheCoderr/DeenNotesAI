import { formatCityCountryLabel } from "./location-label";

export function isTechnicalLocationLabel(label: string | undefined): boolean {
  return !label || /approximate area/i.test(label);
}

export function friendlyPrayerLocationLabel(input: {
  city?: string;
  region?: string;
  country?: string;
  fallback?: string;
}): string {
  const city = input.city?.trim() ?? "";
  const region = input.region?.trim() ?? "";
  const country = input.country?.trim() ?? "";
  if (city && region) return `${city}, ${region}`;
  if (city || country) return formatCityCountryLabel(city, country, region || undefined);
  if (input.fallback && !isTechnicalLocationLabel(input.fallback)) return input.fallback;
  return "Your selected location";
}
