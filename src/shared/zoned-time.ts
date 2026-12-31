/** Clock times in a named place, without assuming a day is always 24 hours long. */
export type Wall = { year: number; month: number; day: number; hour: number; minute: number };

export function wallAt(ms: number, timeZone: string): Wall {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(ms));
  const of = (type: string) => Number(parts.find((row) => row.type === type)?.value);
  return { year: of("year"), month: of("month"), day: of("day"), hour: of("hour") % 24, minute: of("minute") };
}

const asUtc = (w: Wall) => Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);

/** The moment a clock in `timeZone` shows this time. Looks twice, so a clock change on the way is taken into account. */
export function wallToEpoch(wall: Wall, timeZone: string): number {
  const target = asUtc(wall);
  let guess = target;
  for (let i = 0; i < 2; i++) guess += target - asUtc(wallAt(guess, timeZone));
  return guess;
}

/** "2027-01-11" at 12:00 AM in `timeZone`. */
export function midnight(date: string, timeZone: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return wallToEpoch({ year, month, day, hour: 0, minute: 0 }, timeZone);
}

/** The same clock time some days later. */
export function addLocalDays(ms: number, days: number, timeZone: string): number {
  const at = wallAt(ms, timeZone);
  const moved = new Date(Date.UTC(at.year, at.month - 1, at.day + days));
  return wallToEpoch({ ...at, year: moved.getUTCFullYear(), month: moved.getUTCMonth() + 1, day: moved.getUTCDate() }, timeZone);
}
