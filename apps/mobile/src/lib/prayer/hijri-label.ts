/** AlAdhan sends `date` as `DD-MM-YYYY`. The label should read as one date, not two. */
export function formatHijriLabel(date: string | undefined, monthName: string, year: string): string {
  const raw = date?.trim() ?? "";
  const day = raw.includes("-") ? raw.split("-")[0] : raw;
  return [day, monthName, year].filter(Boolean).join(" ") || "—";
}
