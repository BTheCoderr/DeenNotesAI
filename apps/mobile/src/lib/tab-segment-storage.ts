import AsyncStorage from "@react-native-async-storage/async-storage";

const PRAYER_KEY = "deennotes.mobile.prayer.segment.v1";
const QURAN_KEY = "deennotes.mobile.quran.segment.v1";

export async function readStoredSegment<T extends string>(key: "prayer" | "quran", allowed: readonly T[], fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key === "prayer" ? PRAYER_KEY : QURAN_KEY);
    return allowed.includes(raw as T) ? (raw as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function writeStoredSegment(key: "prayer" | "quran", value: string): Promise<void> {
  await AsyncStorage.setItem(key === "prayer" ? PRAYER_KEY : QURAN_KEY, value);
}
