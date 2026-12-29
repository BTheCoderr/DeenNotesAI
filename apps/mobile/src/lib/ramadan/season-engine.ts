export type RamadanSeason =
  | "before"
  | "during"
  | "lastTen"
  | "eid"
  | "post"
  | "prepareNext"
  | "uncertain";

export type RamadanDayTimes = {
  hijriDay: number;
  gregorianDate: string;
  fajrMs: number | null;
  maghribMs: number | null;
};

export type RamadanSeasonInput = {
  nowMs: number;
  hijriMonth: number | null;
  hijriDay: number | null;
  hijriYear: number | null;
  ramadanDays: RamadanDayTimes[];
  /** Maghrib on the evening before the first fast, when Ramadan begins. */
  ramadanStartMs?: number | null;
  todayFajrMs: number | null;
  todayMaghribMs: number | null;
  restMode: boolean;
  /** Development override. Callers must pass null outside development. */
  overrideSeason?: RamadanSeason | null;
};

export type RamadanCountdown = {
  label: string;
  targetMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

export type RamadanSeasonResult = {
  season: RamadanSeason;
  certain: boolean;
  hijriYear: number | null;
  ramadanDay: number | null;
  ramadanLength: number | null;
  startDate: string | null;
  endDate: string | null;
  moonSightingNote: string;
  countdown: RamadanCountdown | null;
  lastTenRemaining: number | null;
};

const SIGHTING =
  "Calculated dates can differ from local moon sighting. Follow your community when they differ.";

export function splitCountdown(
  targetMs: number,
  nowMs: number,
): { days: number; hours: number; minutes: number; seconds: number } {
  const remain = Math.max(0, targetMs - nowMs);
  const secondsTotal = Math.floor(remain / 1000);
  const minutesTotal = Math.floor(secondsTotal / 60);
  return {
    days: Math.floor(minutesTotal / (60 * 24)),
    hours: Math.floor((minutesTotal % (60 * 24)) / 60),
    minutes: minutesTotal % 60,
    seconds: secondsTotal % 60,
  };
}

function countdown(label: string, targetMs: number | null, nowMs: number): RamadanCountdown | null {
  if (targetMs == null || !Number.isFinite(targetMs)) return null;
  return { label, targetMs, ...splitCountdown(targetMs, nowMs) };
}

function seasonFromHijri(month: number, day: number): RamadanSeason {
  if (month === 9 && day >= 21) return "lastTen";
  if (month === 9) return "during";
  if (month === 10 && day === 1) return "eid";
  if (month === 10) return "post";
  if (month === 8) return "before";
  if (month >= 11 || month <= 7) return "prepareNext";
  return "uncertain";
}

/**
 * Seasonal Ramadan state from validated Hijri day data and local prayer timestamps.
 * Does not assume a 30-day month and does not use UTC calendar dates.
 */
export function resolveRamadanSeason(input: RamadanSeasonInput): RamadanSeasonResult {
  const days = input.ramadanDays.filter((day) => day.hijriDay >= 1);
  const length = days.length || null;
  const startDate = days[0]?.gregorianDate ?? null;
  const endDate = days.length ? days[days.length - 1]?.gregorianDate ?? null : null;
  const hijriReady =
    typeof input.hijriMonth === "number" &&
    input.hijriMonth >= 1 &&
    input.hijriMonth <= 12 &&
    typeof input.hijriDay === "number" &&
    input.hijriDay >= 1;

  let season: RamadanSeason = hijriReady ? seasonFromHijri(input.hijriMonth!, input.hijriDay!) : "uncertain";
  if (input.overrideSeason) season = input.overrideSeason;

  const ramadanDay =
    season === "during" || season === "lastTen"
      ? input.overrideSeason
        ? Math.min(length ?? 30, Math.max(1, input.hijriDay ?? 1))
        : input.hijriMonth === 9
          ? input.hijriDay
          : null
      : null;

  let live: RamadanCountdown | null = null;
  if (season === "before" || season === "prepareNext") {
    const start = input.ramadanStartMs ?? null;
    const firstFast = days.find((day) => day.hijriDay === 1)?.fajrMs ?? null;
    if (start != null && input.nowMs < start) live = countdown("Until Ramadan", start, input.nowMs);
    else if (firstFast != null && input.nowMs < firstFast) {
      live = countdown("Until the first fast", firstFast, input.nowMs);
    }
  } else if (season === "during" || season === "lastTen") {
    const fajr = input.todayFajrMs;
    const maghrib = input.todayMaghribMs;
    if (fajr != null && input.nowMs < fajr) live = countdown("Until Fajr", fajr, input.nowMs);
    else if (maghrib != null && input.nowMs < maghrib) live = countdown("Until iftar", maghrib, input.nowMs);
    else {
      const next = days.find((day) => (day.fajrMs ?? 0) > input.nowMs);
      live = countdown("Until next Fajr", next?.fajrMs ?? null, input.nowMs);
    }
  }

  const lastTenRemaining =
    season === "lastTen" && length && input.hijriDay
      ? Math.max(0, length - input.hijriDay + 1)
      : null;

  return {
    season,
    certain: hijriReady && (season === "before" || season === "prepareNext" ? Boolean(startDate) : true),
    hijriYear: input.hijriYear,
    ramadanDay,
    ramadanLength: length,
    startDate,
    endDate,
    moonSightingNote: SIGHTING,
    countdown: live,
    lastTenRemaining,
  };
}

/** Overrides are ignored unless the caller confirms a development build. */
export function developmentSeasonOverride(isDev: boolean, value: string | null): RamadanSeason | null {
  if (!isDev || !value) return null;
  const allowed: RamadanSeason[] = ["before", "during", "lastTen", "eid", "post", "prepareNext"];
  return allowed.includes(value as RamadanSeason) ? (value as RamadanSeason) : null;
}

/** Date overrides are ignored unless the caller confirms a development build. */
export function developmentDateOverride(
  isDev: boolean,
  month: number | null,
  day: number | null,
): { hijriMonth: number; hijriDay: number } | null {
  if (!isDev || month == null || day == null) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (!Number.isInteger(day) || day < 1 || day > 30) return null;
  return { hijriMonth: month, hijriDay: day };
}
