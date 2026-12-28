/** Wall-clock pieces for prayer UI labels. */
export function formatPrayerClock(
  epochMs: number | null | undefined,
  timeZone?: string,
): { time: string; period: string } {
  if (epochMs == null || !Number.isFinite(epochMs)) return { time: "—", period: "" };
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    ...(timeZone ? { timeZone } : {}),
  }).formatToParts(new Date(epochMs));
  const time = parts
    .filter((p) => p.type === "hour" || p.type === "minute" || p.type === "literal")
    .map((p) => p.value)
    .join("")
    .trim();
  const period = parts.find((p) => p.type === "dayPeriod")?.value ?? "";
  return { time, period };
}

export function formatRelativeMinutes(epochMs: number | null | undefined, now: number): string {
  if (epochMs == null || !Number.isFinite(epochMs)) return "";
  const mins = Math.max(0, Math.ceil((epochMs - now) / 60_000));
  if (mins <= 1) return "in a minute";
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `in ${h} hr ${m} min` : `in ${h} hr`;
}