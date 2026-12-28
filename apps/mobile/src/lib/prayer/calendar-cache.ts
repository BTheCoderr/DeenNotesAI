import AsyncStorage from "@react-native-async-storage/async-storage";

import type { PrayerCalendarPayload } from "../../api/types";

export async function readMonthCache(key: string): Promise<PrayerCalendarPayload | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PrayerCalendarPayload;
    if (!parsed || parsed.ok !== true || !Array.isArray(parsed.days)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function writeMonthCache(key: string, payload: PrayerCalendarPayload): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(payload));
  } catch {
    /* cache is best-effort */
  }
}
