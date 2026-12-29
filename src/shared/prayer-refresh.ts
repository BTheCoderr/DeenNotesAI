// Schedule one wake-up after the next prayer or local midnight. A stale
// upstream timestamp must never trigger an immediate refetch loop.
export function prayerRefreshAt(now: number, epoch?: number | null) {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 1, 0);
  const next = typeof epoch === "number" && Number.isFinite(epoch) && epoch > now
    ? epoch + 1000 : now + 15 * 60_000;
  return Math.min(next, midnight.getTime());
}
