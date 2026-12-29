/** "Today", "Yesterday", a weekday within the week, then "Dec 24". */
export function dayLabel(at: number | string, now = Date.now()): string {
  const date = new Date(at);
  if (!Number.isFinite(date.getTime())) return "";
  const start = (value: number) => new Date(value).setHours(0, 0, 0, 0);
  const days = Math.round((start(now) - start(date.getTime())) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return date.toLocaleDateString("en-US", { weekday: "long" });
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
}
