import type { PrayerName, PrayerTodayPayload } from "../../api/types";

const ARCH_PRAYERS: PrayerName[] = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

/** Epoch milliseconds for the five salah anchors on the arch (excludes Sunrise). */
export function prayerArchEpochs(payload: PrayerTodayPayload): number[] {
  const out: number[] = [];
  for (const name of ARCH_PRAYERS) {
    const iso = payload.timingsIso?.[name];
    if (!iso) continue;
    const t = Date.parse(iso);
    if (Number.isFinite(t)) out.push(t);
  }
  return out;
}