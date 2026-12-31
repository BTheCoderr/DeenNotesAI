import type { RamadanDayTimes } from "./season-engine";

export type FastTime = { name: "Fajr" | "Maghrib"; at: number };

/** The next Fajr or Maghrib within this Ramadan. Null outside it, or when the calendar is missing. */
export function nextFastTime(days: readonly RamadanDayTimes[], startMs: number | null, now: number): FastTime | null {
  if (startMs == null || now < startMs) return null;
  const times = days.flatMap((day): FastTime[] => [
    ...(day.fajrMs != null ? [{ name: "Fajr" as const, at: day.fajrMs }] : []),
    ...(day.maghribMs != null ? [{ name: "Maghrib" as const, at: day.maghribMs }] : []),
  ]);
  return times.filter((row) => row.at > now).sort((a, b) => a.at - b.at)[0] ?? null;
}

/** "2 hours 5 minutes". */
export function timeLeft(ms: number): string {
  const total = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const say = (n: number, word: string) => (n ? `${n} ${word}${n === 1 ? "" : "s"}` : "");
  return [say(hours, "hour"), say(minutes, "minute")].filter(Boolean).join(" ");
}
