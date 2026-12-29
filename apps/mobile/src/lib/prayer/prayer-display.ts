/** Wall-clock pieces for prayer UI labels. */
export function prefersHour12(hour12?: boolean): boolean {
  if (typeof hour12 === "boolean") return hour12;
  const resolved = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12;
  return resolved !== false;
}

export function formatPrayerClock(
  epochMs: number | null | undefined,
  timeZone?: string,
  hour12?: boolean,
): { time: string; period: string } {
  if (epochMs == null || !Number.isFinite(epochMs)) return { time: "—", period: "" };
  const use12 = prefersHour12(hour12);
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: use12,
    ...(timeZone ? { timeZone } : {}),
  }).formatToParts(new Date(epochMs));
  const time = parts
    .filter((p) => p.type === "hour" || p.type === "minute" || p.type === "literal")
    .map((p) => p.value)
    .join("")
    .trim();
  const period = use12 ? (parts.find((p) => p.type === "dayPeriod")?.value ?? "") : "";
  return { time, period };
}

export function formatPrayerClockLabel(
  clock: string | undefined,
  iso: string | undefined,
  timeZone?: string,
  hour12?: boolean,
): string {
  const epoch = iso && iso.includes("T") ? Date.parse(iso) : null;
  if (epoch && Number.isFinite(epoch)) {
    const formatted = formatPrayerClock(epoch, timeZone, hour12);
    return [formatted.time, formatted.period].filter(Boolean).join(" ");
  }
  return clock?.trim() || "—";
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