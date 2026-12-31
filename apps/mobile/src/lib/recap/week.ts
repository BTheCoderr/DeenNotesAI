import { isGratitudeNote } from "../gratitude/journal";
import { JOURNEYS, type Journey } from "../journeys/registry";
import { nextDay, type JourneysState } from "../journeys/state";
import type { NoteEntry } from "../notes/entries";
import type { ContinueReadingState } from "../quran-continue-reading";
import { dayBefore, type RecapState, type Stretch } from "./recap-storage";

export type Week = {
  /** The first day of these seven, as a moment. */
  from: number;
  read: { days: number; surahs: { surah: number; stretch: Stretch }[] };
  /** Where they stopped, when that was this week. */
  stopped: { surahId: number; ayah: number } | null;
  bookmarks: number;
  kept: NoteEntry[];
  journeys: { journey: Journey; kept: number; next: number | null }[];
  gratitude: number;
};

/**
 * The last seven days, from what is already on this phone. It says what there is and never what there is not:
 * no totals to reach, no comparison with another week, and no day that was "missed".
 */
export function buildWeek(input: { now: number; recap: RecapState; entries: readonly NoteEntry[]; journeys: JourneysState | null; place: ContinueReadingState | null }): Week {
  const { now, recap, entries, journeys, place } = input;
  const date = new Date(now);
  const from = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 6).getTime();
  const within = (at: number) => at >= from && at <= now;
  const firstDay = dayBefore(now, 6);
  const today = dayBefore(now, 0);
  const days = Object.entries(recap.days).filter(([day]) => day >= firstDay && day <= today).sort(([a], [b]) => b.localeCompare(a));
  const surahs = new Map<number, Stretch>();
  for (const [, row] of days) {
    for (const [key, [first, last]] of Object.entries(row)) {
      const had = surahs.get(Number(key));
      surahs.set(Number(key), had ? [Math.min(had[0], first), Math.max(had[1], last)] : [first, last]);
    }
  }
  const mine = entries.filter((row) => within(row.at)).sort((a, b) => b.at - a.at);
  return {
    from,
    read: { days: days.length, surahs: [...surahs].map(([surah, stretch]) => ({ surah, stretch })) },
    stopped: place && within(place.updatedAt) ? { surahId: place.surahId, ayah: place.ayah } : null,
    bookmarks: mine.filter((row) => row.kind === "bookmark").length,
    kept: mine.filter((row) => row.kind !== "bookmark" && row.kind !== "dua"),
    journeys: JOURNEYS.flatMap((journey) => {
      const all = journeys?.mine[journey.slug];
      if (!all) return [];
      const kept = [all.current, ...all.past].flatMap((run) => Object.values(run.days)).filter((day) => within(day.savedAt)).length;
      return kept ? [{ journey, kept, next: nextDay(journey, all.current) }] : [];
    }),
    gratitude: mine.filter((row) => isGratitudeNote(row.id)).length,
  };
}

const count = (n: number, one: string, many: string) => (n ? [`${n} ${n === 1 ? one : many}`] : []);

/** "2 reflections on ayahs, 1 note and 1 khutbah" */
export function keptSentence(kept: readonly NoteEntry[]): string {
  const of = (kind: NoteEntry["kind"]) => kept.filter((row) => row.kind === kind).length;
  const parts = [...count(of("ayah"), "reflection on an ayah", "reflections on ayahs"), ...count(of("notes"), "note", "notes"), ...count(of("khutbah"), "khutbah", "khutbahs")];
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0] ?? "";
}
