import { PRAYER_REFERENCE_PROVIDENCE } from "../../contracts/prayer-preferences";

export function formatCityCountryLabel(city: string, country: string, region?: string): string {
  const c = city.trim();
  const co = country.trim();
  const r = region?.trim();
  if (!c && !co) return "Location not set";
  if (r && c && co) return `${c}, ${r}, ${co}`;
  if (c && co) return `${c}, ${co}`;
  return c || co || "Location not set";
}

/** For tests and explicit Providence picks only. */
export function referenceProvidenceLabelParts() {
  return {
    city: PRAYER_REFERENCE_PROVIDENCE.city,
    region: PRAYER_REFERENCE_PROVIDENCE.region,
    country: PRAYER_REFERENCE_PROVIDENCE.country,
    label: "Providence, Rhode Island, United States",
  };
}
