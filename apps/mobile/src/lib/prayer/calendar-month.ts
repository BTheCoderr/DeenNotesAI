export type CalendarYmd = { year: number; month: number; day: number };

export type MonthGridCell = {
  iso: string;
  year: number;
  month: number;
  day: number;
  inMonth: boolean;
  weekday: number;
};

export type IslamicOccasion = {
  id: string;
  label: string;
  estimated: boolean;
};

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function weekdayLabels(): readonly string[] {
  return WEEKDAY_LABELS;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function parseIsoDate(iso: string): CalendarYmd | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function parseAladhanGregorianDate(raw: string | undefined): CalendarYmd | null {
  if (!raw) return null;
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(raw.trim());
  if (!m) return parseIsoDate(raw.trim());
  return parseIsoDate(toIsoDate(Number(m[3]), Number(m[2]), Number(m[1])));
}

export function localYmd(timeZone: string | undefined, at: Date = new Date()): CalendarYmd {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timeZone || undefined,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(at);
  const picked: Record<string, number> = {};
  for (const p of parts) {
    if (p.type === "year" || p.type === "month" || p.type === "day") picked[p.type] = Number(p.value);
  }
  return { year: picked.year, month: picked.month, day: picked.day };
}

export function weekdayForYmd(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0)).getUTCDay();
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12 + 12) % 12 + 1 };
}

export function monthGrid(year: number, month: number): MonthGridCell[] {
  const firstWeekday = weekdayForYmd(year, month, 1);
  const length = daysInMonth(year, month);
  const prev = shiftMonth(year, month, -1);
  const prevLength = daysInMonth(prev.year, prev.month);
  const cells: MonthGridCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const offset = i - firstWeekday + 1;
    if (offset < 1) {
      const day = prevLength + offset;
      cells.push({
        iso: toIsoDate(prev.year, prev.month, day),
        year: prev.year,
        month: prev.month,
        day,
        inMonth: false,
        weekday: i % 7,
      });
    } else if (offset > length) {
      const next = shiftMonth(year, month, 1);
      const day = offset - length;
      cells.push({
        iso: toIsoDate(next.year, next.month, day),
        year: next.year,
        month: next.month,
        day,
        inMonth: false,
        weekday: i % 7,
      });
    } else {
      cells.push({
        iso: toIsoDate(year, month, offset),
        year,
        month,
        day: offset,
        inMonth: true,
        weekday: i % 7,
      });
    }
  }
  return cells;
}

export function formatMonthHeading(year: number, month: number): string {
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}

export function formatFullGregorian(year: number, month: number, day: number): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function occasionsForDay(input: {
  hijriMonth?: number;
  hijriDay?: number;
  weekday: number;
}): IslamicOccasion[] {
  const out: IslamicOccasion[] = [];
  if (input.weekday === 5) out.push({ id: "friday", label: "Friday", estimated: false });
  const month = input.hijriMonth;
  const day = input.hijriDay;
  if (month === 9) out.push({ id: "ramadan", label: "Ramadan", estimated: true });
  if (month === 10 && day === 1) out.push({ id: "eid-fitr", label: "Eid al-Fitr", estimated: true });
  if (month === 12 && day === 9) out.push({ id: "arafah", label: "Day of Arafah", estimated: true });
  if (month === 12 && day === 10) out.push({ id: "eid-adha", label: "Eid al-Adha", estimated: true });
  if (month === 1 && day === 1) out.push({ id: "new-year", label: "Islamic New Year", estimated: true });
  if (month === 1 && day === 10) out.push({ id: "ashura", label: "Ashura", estimated: true });
  return out;
}

export function msUntilNextLocalMidnight(timeZone: string | undefined, at: Date = new Date()): number {
  const today = localYmd(timeZone, at);
  const tomorrow = new Date(Date.UTC(today.year, today.month - 1, today.day + 1, 12, 0, 0));
  const next = localYmd(timeZone, tomorrow);
  // Walk forward in 15-minute steps from now until the local date changes, then refine.
  let cursor = at.getTime();
  const limit = cursor + 36 * 60 * 60 * 1000;
  while (cursor < limit) {
    const ymd = localYmd(timeZone, new Date(cursor));
    if (ymd.year !== today.year || ymd.month !== today.month || ymd.day !== today.day) {
      return Math.max(1_000, cursor - at.getTime());
    }
    cursor += 15 * 60 * 1000;
  }
  void next;
  return 60 * 60 * 1000;
}

export function shouldAcceptMonthResponse(input: {
  requestedYear: number;
  requestedMonth: number;
  responseYear: number;
  responseMonth: number;
  requestId: number;
  latestRequestId: number;
}): boolean {
  return (
    input.requestId === input.latestRequestId &&
    input.requestedYear === input.responseYear &&
    input.requestedMonth === input.responseMonth
  );
}

export function cacheKeyForMonth(input: {
  year: number;
  month: number;
  location: string;
  method: number;
  school: number;
  adjustment?: number;
  timeZone?: string;
}): string {
  return [
    "deennotes.prayer.month.v2",
    input.year,
    input.month,
    input.location,
    input.method,
    input.school,
    input.adjustment ?? "none",
    input.timeZone ?? "local",
  ].join(":");
}

/** The calendar row for one exact date. Never a row that only shares the day number. */
export function dayForIso<T extends { gregorianIso?: string | null }>(days: readonly T[] | undefined, iso: string): T | undefined {
  return days?.find((row) => row.gregorianIso === iso);
}

/** The day to open when the month changes: today in its own month, otherwise the first. */
export function firstDayToShow(
  month: { year: number; month: number },
  today: { year: number; month: number; day: number },
): string {
  const here = month.year === today.year && month.month === today.month;
  return toIsoDate(month.year, month.month, here ? today.day : 1);
}
