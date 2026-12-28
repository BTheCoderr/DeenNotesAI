/** Gregorian calendar day for a prayer location (DD-MM-YYYY for AlAdhan), never UTC rollover. */

export function gregorianDateSegmentDdMmYyyy(timeZone: string, at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(at);
  const picked: Record<string, number> = {};
  for (const p of parts) {
    if (p.type === "year" || p.type === "month" || p.type === "day") {
      picked[p.type] = Number(p.value);
    }
  }
  const day = String(picked.day).padStart(2, "0");
  const month = String(picked.month).padStart(2, "0");
  return `${day}-${month}-${picked.year}`;
}

export function tomorrowGregorianSegmentDdMmYyyy(timeZone: string, at: Date = new Date()): string {
  const today = gregorianDateSegmentDdMmYyyy(timeZone, at);
  const [dd, mm, yyyy] = today.split("-").map((s) => Number(s));
  const noonUtc = new Date(Date.UTC(yyyy, mm - 1, dd, 12, 0, 0));
  noonUtc.setUTCDate(noonUtc.getUTCDate() + 1);
  return gregorianDateSegmentDdMmYyyy(timeZone, noonUtc);
}