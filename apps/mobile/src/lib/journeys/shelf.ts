import { JOURNEYS, canJoin, type Journey } from "./registry";
import { kept, standing, type JourneysState } from "./state";
import { featuredJourney, journeyWindow, type JourneyWindow, type RamadanMoments } from "./window";

export type ShelfRow = { journey: Journey; window: JourneyWindow; mine: ReturnType<typeof standing> };
export type Shelf = { featured: ShelfRow | null; going: ShelfRow[]; open: ShelfRow[]; upcoming: ShelfRow[]; done: ShelfRow[]; past: ShelfRow[]; collections: { journey: Journey; kept: number }[] };

/** Every journey on exactly one shelf. The featured one is on its own shelf too, so a season that goes first hides nothing. */
export function journeyShelf(state: JourneysState, now: number, moments: RamadanMoments | null, journeys: readonly Journey[] = JOURNEYS): Shelf {
  const rows = journeys.filter(canJoin).map((journey): ShelfRow => ({ journey, window: journeyWindow(journey, now, moments), mine: standing(state, journey.slug) }));
  const fresh = rows.filter((row) => row.mine.state === "none");
  const first = featuredJourney(now, moments, (slug) => standing(state, slug), journeys);
  return {
    featured: rows.find((row) => row.journey === first) ?? null,
    going: rows.filter((row) => row.mine.state === "going" || row.mine.state === "paused").sort((a, b) => b.mine.at - a.mine.at),
    open: fresh.filter((row) => row.window.phase === "active").sort((a, b) => b.journey.priority - a.journey.priority || a.window.closesAt - b.window.closesAt),
    upcoming: fresh.filter((row) => row.window.phase === "upcoming").sort((a, b) => a.window.opensAt - b.window.opensAt),
    done: rows.filter((row) => row.mine.state === "done").sort((a, b) => b.mine.at - a.mine.at),
    past: fresh.filter((row) => row.window.phase === "ended" && row.journey.archive).sort((a, b) => b.window.closesAt - a.window.closesAt),
    collections: rows.flatMap(({ journey }) => {
      const mine = state.mine[journey.slug];
      const total = mine ? [mine.current, ...mine.past].reduce((sum, run) => sum + kept(run), 0) : 0;
      return total ? [{ journey, kept: total }] : [];
    }),
  };
}
