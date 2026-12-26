/** Explicit, changeable local preferences; never infer worship behavior. */
export const DAILY_FOCUS_IDS = ["quran", "salah", "reflection"] as const;
export type DailyFocus = (typeof DAILY_FOCUS_IDS)[number];
export type DailyFocusPreference = {
  version: 1;
  focus: DailyFocus | null;
  preparingForRamadan: boolean;
};

export const DEFAULT_DAILY_FOCUS: DailyFocusPreference = {
  version: 1, focus: null, preparingForRamadan: false,
};

export function normalizeDailyFocus(input: unknown): DailyFocusPreference {
  if (!input || typeof input !== "object") return { ...DEFAULT_DAILY_FOCUS };
  const row = input as Record<string, unknown>;
  if (row.version !== 1) return { ...DEFAULT_DAILY_FOCUS };
  const focus = DAILY_FOCUS_IDS.find((id) => id === row.focus) ?? null;
  return { version: 1, focus, preparingForRamadan: row.preparingForRamadan === true };
}

export const DAILY_FOCUS_COPY: Record<DailyFocus, { label: string; action: string; daily: string; ramadan: string }> = {
  quran: { label: "Quran", action: "Open Quran", daily: "Make a little time to read or listen today.", ramadan: "Start a reading rhythm you can carry into Ramadan." },
  salah: { label: "Salah", action: "Open Salah planner", daily: "Arrange your day around the prayer windows.", ramadan: "Make room for prayer and plan your daily responsibilities." },
  reflection: { label: "Reflection", action: "Open reflections", daily: "Write down one thought worth returning to.", ramadan: "Reflect on what you hope to carry into the month." },
};
