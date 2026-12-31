import { splitVerse, type VerseKey } from "../library/verse-links";
import type { Journey } from "./registry";

/** Points at the note that was kept. The words are only ever in the note. */
export type KeptDay = { noteId: string; theme: string; savedAt: number; /** Only when the day has an ayah. */ verse?: VerseKey; surah?: number; ayah?: number };
export type Run = { run: number; joinedAt: number; pausedAt?: number; completedAt?: number; days: Record<string, KeptDay> };
export type Clock = { hour: number; minute: number };
export type MyJourney = {
  current: Run;
  /** Earlier times through it. */
  past: Run[];
  /** The folder made for it. Kept even if someone removes that folder, so it is never made again without asking. */
  folderId?: string;
};
export type JourneysState = { version: 1; mine: Record<string, MyJourney>; /** Optional daily reminder. */ remind: Record<string, Clock>; /** Told once when it opens. */ tell: string[] };

export const emptyJourneys = (): JourneysState => ({ version: 1, mine: {}, remind: {}, tell: [] });

const num = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;

function ayahOf(verse: unknown): Pick<KeptDay, "verse" | "surah" | "ayah"> {
  if (typeof verse !== "string") return {};
  const at = splitVerse(verse);
  return { verse: verse as VerseKey, surah: at.chapter, ayah: at.verse };
}

function cleanRun(input: unknown): Run | null {
  const row = input as Partial<Run> | null;
  if (!row || typeof row !== "object" || !num(row.run) || !num(row.joinedAt)) return null;
  const days: Run["days"] = {};
  for (const [day, value] of Object.entries((row.days ?? {}) as Record<string, Partial<KeptDay>>)) {
    if (!/^[1-9]\d?$/.test(day) || !value || typeof value.noteId !== "string" || typeof value.theme !== "string" || !num(value.savedAt)) continue;
    days[day] = { noteId: value.noteId, theme: value.theme, savedAt: value.savedAt, ...ayahOf(value.verse) };
  }
  return { run: row.run, joinedAt: row.joinedAt, days, ...(num(row.pausedAt) ? { pausedAt: row.pausedAt } : {}), ...(num(row.completedAt) ? { completedAt: row.completedAt } : {}) };
}

/** Null when the file is not ours to read, so it can be set aside and never written over. */
export function parseJourneys(input: unknown): JourneysState | null {
  const row = input as Partial<JourneysState> | null;
  if (!row || typeof row !== "object" || row.version !== 1) return null;
  const next = emptyJourneys();
  for (const [slug, value] of Object.entries(row.mine ?? {})) {
    const current = cleanRun(value?.current);
    if (!current) continue;
    next.mine[slug] = {
      current,
      past: (Array.isArray(value.past) ? value.past : []).flatMap((run) => cleanRun(run) ?? []),
      ...(typeof value.folderId === "string" ? { folderId: value.folderId } : {}),
    };
  }
  for (const [slug, clock] of Object.entries(row.remind ?? {})) {
    if (Number.isInteger(clock?.hour) && Number.isInteger(clock?.minute)) next.remind[slug] = allowedClock(clock);
  }
  next.tell = Array.isArray(row.tell) ? [...new Set(row.tell.filter((slug) => typeof slug === "string"))] : [];
  return next;
}

/** Nothing is ever sent from 9:30 at night until 7 in the morning. */
export const EARLIEST = 7 * 60;
export const LATEST = 21 * 60;
export function allowedClock({ hour, minute }: Clock): Clock {
  const total = Math.min(LATEST, Math.max(EARLIEST, hour * 60 + minute));
  return { hour: Math.floor(total / 60), minute: total % 60 };
}

const withMine = (state: JourneysState, slug: string, mine: MyJourney): JourneysState => ({ ...state, mine: { ...state.mine, [slug]: mine } });

/** Joining twice changes nothing. The public dates play no part here. */
export function join(state: JourneysState, journey: Journey, now: number): JourneysState {
  if (state.mine[journey.slug]) return state;
  return withMine({ ...state, tell: state.tell.filter((slug) => slug !== journey.slug) }, journey.slug, { current: { run: 1, joinedAt: now, days: {} }, past: [] });
}

export function pause(state: JourneysState, slug: string, now: number): JourneysState {
  const mine = state.mine[slug];
  return !mine || mine.current.pausedAt || mine.current.completedAt ? state : withMine(state, slug, { ...mine, current: { ...mine.current, pausedAt: now } });
}

export function resume(state: JourneysState, slug: string): JourneysState {
  const mine = state.mine[slug];
  if (!mine?.current.pausedAt) return state;
  const current = { ...mine.current };
  delete current.pausedAt;
  return withMine(state, slug, { ...mine, current });
}

/** Another time through. What was kept before stays in the archive and in the library. */
export function beginAgain(state: JourneysState, slug: string, now: number): JourneysState {
  const mine = state.mine[slug];
  if (!mine?.current.completedAt) return state;
  return withMine(state, slug, { ...mine, current: { run: mine.current.run + 1, joinedAt: now, days: {} }, past: [mine.current, ...mine.past] });
}

export function keepDay(state: JourneysState, journey: Journey, day: number, noteId: string, now: number): JourneysState {
  const mine = state.mine[journey.slug];
  const plan = journey.days[day - 1];
  if (!mine || !plan) return state;
  const before = mine.current.days[day];
  const days: Run["days"] = { ...mine.current.days, [day]: { noteId, theme: plan.theme, savedAt: before?.savedAt ?? now, ...ayahOf(plan.verse) } };
  const current: Run = { ...mine.current, days };
  delete current.pausedAt;
  if (!current.completedAt && journey.days.every((_, index) => days[index + 1])) current.completedAt = now;
  return withMine(state, journey.slug, { ...mine, current });
}

export const kept = (run: Run) => Object.keys(run.days).length;

/** The next day to open, or null when all are kept. There is no "missed": a day simply has not been opened yet. */
export function nextDay(journey: Journey, run: Run): number | null {
  const index = journey.days.findIndex((_, i) => !run.days[i + 1]);
  return index < 0 ? null : index + 1;
}

export function standing(state: JourneysState | null, slug: string): { state: "none" | "going" | "paused" | "done"; at: number } {
  const run = state?.mine[slug]?.current;
  if (!run) return { state: "none", at: 0 };
  const latest = Math.max(run.joinedAt, ...Object.values(run.days).map((day) => day.savedAt));
  return run.completedAt ? { state: "done", at: run.completedAt } : { state: run.pausedAt ? "paused" : "going", at: latest };
}

/** Which journey, time through and day each note belongs to. */
export function notesOnJourneys(state: JourneysState): Map<string, { slug: string; run: number; day: number; theme: string }> {
  const out = new Map<string, { slug: string; run: number; day: number; theme: string }>();
  for (const [slug, mine] of Object.entries(state.mine)) {
    for (const run of [mine.current, ...mine.past]) {
      for (const [day, row] of Object.entries(run.days)) out.set(row.noteId, { slug, run: run.run, day: Number(day), theme: row.theme });
    }
  }
  return out;
}

/** Brings a guest's journeys into an account. A journey the account already has is left alone. */
export function mergeGuestJourneys(mine: JourneysState, guest: JourneysState): JourneysState {
  return { version: 1, mine: { ...guest.mine, ...mine.mine }, remind: { ...guest.remind, ...mine.remind }, tell: [...new Set([...mine.tell, ...guest.tell])].filter((slug) => !mine.mine[slug]) };
}
