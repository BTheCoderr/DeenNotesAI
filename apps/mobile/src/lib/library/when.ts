/** The dates someone can narrow their library to. Counted in calendar days on this phone. */
export type When = "week" | "month" | "year";
export const WHENS: { id: When; label: string }[] = [
  { id: "week", label: "The last 7 days" },
  { id: "month", label: "This month" },
  { id: "year", label: "This year" },
];

/** The first moment included. */
export function whenStarts(when: When, now: number): number {
  const at = new Date(now);
  if (when === "week") return new Date(at.getFullYear(), at.getMonth(), at.getDate() - 6).getTime();
  return new Date(at.getFullYear(), when === "month" ? at.getMonth() : 0, 1).getTime();
}
