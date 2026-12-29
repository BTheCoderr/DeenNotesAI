/** Private, explicitly marked daily actions. Not a measure of worship or faith. */
export const RHYTHM_IDS = ["quran", "reflection", "salah"] as const;
export type RhythmId = (typeof RHYTHM_IDS)[number];
export type RhythmState = { version: 1; day: string; marked: RhythmId[] };
export function rhythmDayKey(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}
export function normalizeRhythm(input: unknown, day: string): RhythmState {
  if (!input || typeof input !== "object") return { version: 1, day, marked: [] };
  const row = input as Record<string, unknown>;
  const marked = row.version === 1 && row.day === day && Array.isArray(row.marked) ? row.marked : [];
  return { version: 1, day, marked: RHYTHM_IDS.filter((id) => marked.includes(id)) };
}
export function toggleRhythm(state: RhythmState, id: RhythmId, day: string): RhythmState {
  const current = normalizeRhythm(state, day);
  const marked = current.marked.includes(id) ? current.marked.filter((v) => v !== id) : [...current.marked, id];
  return normalizeRhythm({ ...current, marked }, day);
}
export function minutesUntil(next: number | null | undefined, now: number): number | null {
  if (typeof next !== "number" || !Number.isFinite(next) || !Number.isFinite(now) || next <= now) return null;
  return Math.ceil((next - now) / 60000);
}

export function visibleRhythm(state: RhythmState, paused: boolean) {
  const ids = RHYTHM_IDS.filter(id => !paused || id !== "salah");
  return { ids, complete: ids.every(id => state.marked.includes(id)) };
}
