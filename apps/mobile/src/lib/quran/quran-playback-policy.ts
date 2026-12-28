/** Supported Quran recitation speeds (applied through the managed player). */
export const QURAN_PLAYBACK_RATES = [0.75, 1, 1.25, 1.5] as const;
export type QuranPlaybackRate = (typeof QURAN_PLAYBACK_RATES)[number];

export type QuranRepeatMode = "off" | "ayah" | "surah";

export type AyahAdvanceInput = {
  ayah: number;
  verseCount: number;
  repeatMode: QuranRepeatMode;
};

export type AyahAdvancePlan =
  | { action: "play"; ayah: number }
  | { action: "stop" };

/** Decides what plays after an ayah mp3 finishes (continuous listen + repeat). */
export function planAfterAyahFinished(input: AyahAdvanceInput): AyahAdvancePlan {
  const { ayah, verseCount, repeatMode } = input;
  const count = Math.max(1, Math.trunc(verseCount));
  const n = Math.max(1, Math.trunc(ayah));

  if (repeatMode === "ayah") {
    return { action: "play", ayah: n };
  }

  if (n < count) {
    return { action: "play", ayah: n + 1 };
  }

  if (repeatMode === "surah") {
    return { action: "play", ayah: 1 };
  }

  return { action: "stop" };
}

export function normalizePlaybackRate(raw: unknown): QuranPlaybackRate {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (QURAN_PLAYBACK_RATES.includes(n as QuranPlaybackRate)) {
    return n as QuranPlaybackRate;
  }
  return 1;
}

export function normalizeRepeatMode(raw: unknown): QuranRepeatMode {
  return raw === "ayah" || raw === "surah" ? raw : "off";
}

export function cyclePlaybackRate(current: QuranPlaybackRate): QuranPlaybackRate {
  const i = QURAN_PLAYBACK_RATES.indexOf(current);
  const next = i < 0 ? 1 : QURAN_PLAYBACK_RATES[(i + 1) % QURAN_PLAYBACK_RATES.length];
  return next;
}

export function cycleRepeatMode(current: QuranRepeatMode): QuranRepeatMode {
  if (current === "off") return "ayah";
  if (current === "ayah") return "surah";
  return "off";
}

export function formatPlaybackRate(rate: QuranPlaybackRate): string {
  if (rate === 1) return "1×";
  return `${rate}×`;
}

export function repeatModeLabel(mode: QuranRepeatMode): string {
  if (mode === "ayah") return "Repeat ayah";
  if (mode === "surah") return "Repeat surah";
  return "Repeat off";
}

export const QURAN_SLEEP_TIMER_MINUTES = [0, 15, 30, 45] as const;
export type QuranSleepTimerMinutes = (typeof QURAN_SLEEP_TIMER_MINUTES)[number];

export function sleepTimerLabel(minutes: QuranSleepTimerMinutes): string {
  return minutes === 0 ? "Sleep timer off" : `Sleep in ${minutes} min`;
}

export function cycleSleepTimer(current: QuranSleepTimerMinutes): QuranSleepTimerMinutes {
  const i = QURAN_SLEEP_TIMER_MINUTES.indexOf(current);
  return QURAN_SLEEP_TIMER_MINUTES[(i + 1) % QURAN_SLEEP_TIMER_MINUTES.length];
}