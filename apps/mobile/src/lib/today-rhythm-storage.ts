import AsyncStorage from "@react-native-async-storage/async-storage";
import { normalizeRhythm, rhythmDayKey, type RhythmId, type RhythmState } from "@shared/today-rhythm";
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

let marking = Promise.resolve();
/** Ticks one of today's three small things once the person has actually done it. Never fails the action itself. */
export function markTodayRhythm(id: RhythmId): Promise<void> {
  marking = marking
    .then(async () => {
      const day = rhythmDayKey(new Date());
      const state = await readTodayRhythm(day);
      if (!state.marked.includes(id)) await writeTodayRhythm({ ...state, marked: [...state.marked, id] });
    })
    .catch(() => {});
  return marking;
}
