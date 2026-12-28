import * as Location from "expo-location";

import type { PrayerCity } from "./cities";

/** Finds any city by name with the phone's own geocoder. No key, and no location permission on iPhone. */
export async function searchCity(query: string): Promise<PrayerCity[]> {
  const places = await Location.geocodeAsync(query.trim());
  const out: PrayerCity[] = [];
  for (const place of places.slice(0, 3)) {
    const [address] = await Location.reverseGeocodeAsync({ latitude: place.latitude, longitude: place.longitude });
    const city = address?.city ?? address?.subregion ?? address?.name;
    if (!address || !city || !address.country) continue;
    if (out.some((row) => row.city === city && row.country === address.country)) continue;
    out.push({ city, country: address.country, region: address.region ?? undefined, timeZone: address.timezone ?? undefined, latitude: place.latitude, longitude: place.longitude });
  }
  return out;
}
