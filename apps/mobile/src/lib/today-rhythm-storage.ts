import AsyncStorage from "@react-native-async-storage/async-storage";
import { normalizeRhythm, type RhythmState } from "@shared/today-rhythm";
const KEY = "deennotes.mobile.today-rhythm.v1";
export async function readTodayRhythm(day: string): Promise<RhythmState> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return normalizeRhythm(null, day);
  try { return normalizeRhythm(JSON.parse(raw), day); }
  catch { return normalizeRhythm(null, day); }
}
export async function writeTodayRhythm(state: RhythmState): Promise<void> {
  // Only the current local day is stored. No analytics or outbound data.
  await AsyncStorage.setItem(KEY, JSON.stringify(normalizeRhythm(state, state.day)));
}
