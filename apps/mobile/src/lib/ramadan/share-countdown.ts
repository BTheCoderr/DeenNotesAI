import type { ShareFact } from "../share/share-text";
import type { RamadanSeasonResult } from "./season-engine";

/**
 * The countdown as a card. Null unless the calendar is known and Ramadan is still ahead. A picture does not count down,
 * so it always says which day it was counted on, and that the date may differ where it is read.
 */
export function ramadanCountdownFact(season: Pick<RamadanSeasonResult, "season" | "certain" | "startDate" | "countdown" | "moonSightingNote">, now: number, timeZone?: string): ShareFact | null {
  const { countdown, startDate } = season;
  // The evening Ramadan begins, the count moves on to the first fast. The card has to say which one it is.
  const what = countdown?.label === "Until Ramadan" ? "Ramadan" : countdown?.label === "Until the first fast" ? "the first fast" : null;
  if (!season.certain || !startDate || !countdown || !what || (season.season !== "before" && season.season !== "prepareNext")) return null;
  const day = new Date(now).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", ...(timeZone ? { timeZone } : {}) });
  const title = countdown.days === 0 ? `Less than a day until ${what}` : `${countdown.days} ${countdown.days === 1 ? "day" : "days"} until ${what}`;
  return { title, note: `Counted on ${day}. The first fast is expected around ${startDate}. ${season.moonSightingNote}` };
}
