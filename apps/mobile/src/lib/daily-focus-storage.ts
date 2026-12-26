import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_DAILY_FOCUS, normalizeDailyFocus, type DailyFocusPreference } from "@shared/daily-focus";

const KEY = "deennotes.mobile.daily-focus.v1";

export async function readDailyFocus(): Promise<DailyFocusPreference> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? normalizeDailyFocus(JSON.parse(raw)) : { ...DEFAULT_DAILY_FOCUS };
  } catch {
    return { ...DEFAULT_DAILY_FOCUS };
  }
}

export async function writeDailyFocus(value: DailyFocusPreference): Promise<void> {
  // Stored only locally. Never forwarded to product analytics.
  await AsyncStorage.setItem(KEY, JSON.stringify(normalizeDailyFocus(value)));
}
