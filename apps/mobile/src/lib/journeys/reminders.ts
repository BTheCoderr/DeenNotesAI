import { JOURNEYS, findJourney } from "./registry";
import { allowedClock, kept, type JourneysState } from "./state";
import { journeyWindow, type RamadanMoments } from "./window";

/** Neutral on a locked screen: never the journey's name, a theme or an ayah. */
export const REMINDER_WORDS = ["Your reflections are here whenever you're ready.", "Take a moment for yourself today.", "Continue where you left off."] as const;
export const OPENING_WORDS = "The journey you asked about is open now.";

export type PlannedReminder = { id: string; at: Date; body: string; slug: string };

/** At most one a day and at most a week ahead. If the app is not opened in that time, they stop by themselves. */
export const REMINDER_DAYS = 7;

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

/** Clock times on this phone. Built from calendar days, so a clock change moves nothing. */
export function planJourneyReminders(state: JourneysState, now: number, moments: RamadanMoments | null = null): PlannedReminder[] {
  const byDay = new Map<string, PlannedReminder>();
  const today = new Date(now);
  const add = (at: Date, body: string, slug: string) => {
    const key = dayKey(at);
    if (at.getTime() > now + 60_000 && !byDay.has(key)) byDay.set(key, { id: `deen-journey-${key}`, at, body, slug });
  };

  for (const slug of state.tell) {
    const journey = findJourney(slug);
    const opensAt = journey && !state.mine[slug] ? journeyWindow(journey, now, moments).opensAt : 0;
    if (opensAt < now) continue;
    // Most open at midnight, so the message waits for the morning.
    const opens = new Date(opensAt);
    let at = new Date(opens.getFullYear(), opens.getMonth(), opens.getDate(), 9);
    if (at.getTime() < opensAt) at = new Date(opens.getFullYear(), opens.getMonth(), opens.getDate() + 1, 9);
    add(at, OPENING_WORDS, slug);
  }

  for (const journey of JOURNEYS) {
    const clock = state.remind[journey.slug];
    const run = state.mine[journey.slug]?.current;
    if (!clock || !run || run.pausedAt || run.completedAt) continue;
    const { hour, minute } = allowedClock(clock);
    const keptToday = Object.values(run.days).some((day) => dayKey(new Date(day.savedAt)) === dayKey(today));
    const left = Math.min(REMINDER_DAYS, journey.days.length - kept(run));
    for (let i = keptToday ? 1 : 0, set = 0; set < left && i <= REMINDER_DAYS; i++) {
      const at = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i, hour, minute);
      if (at.getTime() <= now + 60_000) continue;
      add(at, REMINDER_WORDS[set % REMINDER_WORDS.length], journey.slug);
      set++;
    }
  }
  return [...byDay.values()].sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, REMINDER_DAYS + 1);
}
