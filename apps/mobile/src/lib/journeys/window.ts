import { EVENT_TIME_ZONE, eventDate, eventMoment } from "@shared/events";
import { addLocalDays, wallAt } from "@shared/zoned-time";

import type { RamadanDayTimes } from "../ramadan/season-engine";
import { JOURNEYS, canJoin, type Journey } from "./registry";

export { eventDate };

/** When Ramadan turns, where this person is. Each is a Maghrib from the prayer data, because the day begins at sunset. */
export type RamadanMoments = { startMs: number; lastTenMs: number; endMs: number; timeZone: string };

/** Null unless the whole month is known. A 29 or 30 day month is read from the data, never assumed. */
export function ramadanMoments(days: readonly RamadanDayTimes[], startMs: number | null, timeZone: string | undefined): RamadanMoments | null {
  const last = days[days.length - 1];
  const twentieth = days.find((day) => day.hijriDay === 20)?.maghribMs;
  if (!timeZone || startMs == null || !twentieth || last?.maghribMs == null || last.hijriDay < 29 || days.length !== last.hijriDay) return null;
  return { startMs, lastTenMs: twentieth, endMs: last.maghribMs, timeZone };
}

/**
 * The person's own season for a Ramadan journey, from their prayer calendar with any Hijri correction they set.
 * Null when it is not known, or when the calendar is about another year's Ramadan.
 */
export function localSeason(journey: Journey, moments: RamadanMoments | null): { from: number; to: number; timeZone: string } | null {
  if (!journey.season || !moments) return null;
  const year = wallAt(eventMoment(journey.starts), EVENT_TIME_ZONE).year;
  if (wallAt(moments.startMs, moments.timeZone).year !== year) return null;
  const { startMs, lastTenMs, endMs, timeZone } = moments;
  if (journey.season === "after") return { from: endMs, to: addLocalDays(endMs, 14, timeZone), timeZone };
  return { from: journey.season === "lastTen" ? lastTenMs : startMs, to: endMs, timeZone };
}

export type JourneyWindow = { opensAt: number; closesAt: number; phase: "upcoming" | "active" | "ended"; season: ReturnType<typeof localSeason> };

/**
 * When a journey is on. The campaign dates come from the shared list. Where someone's own Ramadan begins sooner or ends
 * later than the campaign, theirs counts too, so nobody waits for a marketing date. It says nothing about their progress.
 */
export function journeyWindow(journey: Journey, now: number, moments: RamadanMoments | null = null): JourneyWindow {
  const season = localSeason(journey, moments);
  const opensAt = Math.min(eventMoment(journey.starts), season?.from ?? Infinity);
  const closesAt = Math.max(eventMoment(journey.ends), season?.to ?? 0);
  return { opensAt, closesAt, season, phase: now >= closesAt ? "ended" : now >= opensAt ? "active" : "upcoming" };
}

type Standing = "none" | "going" | "paused" | "done";
/** A journey this important goes first while it is on, even over one someone is in the middle of. */
const SEASONAL_FIRST = 100;

/**
 * One journey for Today and the top of the Journeys page. The others are always one tap away, so a season that goes
 * first never closes another. Something paused or finished is never pushed at anyone.
 */
export function featuredJourney(now: number, moments: RamadanMoments | null, standing: (slug: string) => { state: Standing; at: number }, journeys: readonly Journey[] = JOURNEYS): Journey | null {
  const rows = journeys.filter(canJoin).map((journey) => ({ journey, window: journeyWindow(journey, now, moments), mine: standing(journey.slug) }));
  const open = rows
    .filter((row) => row.window.phase === "active" && row.mine.state !== "paused" && row.mine.state !== "done")
    .sort((a, b) => b.journey.priority - a.journey.priority || a.window.closesAt - b.window.closesAt);
  if (open[0] && open[0].journey.priority >= SEASONAL_FIRST) return open[0].journey;
  const going = rows.filter((row) => row.mine.state === "going").sort((a, b) => b.mine.at - a.mine.at)[0];
  if (going) return going.journey;
  if (open[0]) return open[0].journey;
  const soon = rows
    .filter((row) => row.window.phase === "upcoming" && row.mine.state === "none" && row.window.opensAt - now <= 21 * 86_400_000)
    .sort((a, b) => a.window.opensAt - b.window.opensAt)[0];
  if (soon) return soon.journey;
  // For a little while after finishing, a way back to what was kept.
  return rows.filter((row) => row.mine.state === "done" && now - row.mine.at < 14 * 86_400_000).sort((a, b) => b.mine.at - a.mine.at)[0]?.journey ?? null;
}

/** Today only asks for the Ramadan calendar within a month of a Ramadan journey, so it costs nothing the rest of the year. */
export function seasonIsNear(now: number, journeys: readonly Journey[] = JOURNEYS): boolean {
  const near = 30 * 86_400_000;
  return journeys.some((row) => row.season && canJoin(row) && now >= eventMoment(row.starts) - near && now < eventMoment(row.ends) + near);
}
