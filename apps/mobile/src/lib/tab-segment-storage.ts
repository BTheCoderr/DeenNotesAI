import AsyncStorage from "@react-native-async-storage/async-storage";

const KEYS = {
  prayer: "deennotes.mobile.prayer.segment.v1",
  quran: "deennotes.mobile.quran.segment.v1",
  "quran-bookmarks": "deennotes.mobile.quran.bookmark-order.v1",
} as const;
type Place = keyof typeof KEYS;

export async function readStoredSegment<T extends string>(key: Place, allowed: readonly T[], fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(KEYS[key]);
    return allowed.includes(raw as T) ? (raw as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function writeStoredSegment(key: Place, value: string): Promise<void> {
  await AsyncStorage.setItem(KEYS[key], value);
}
