import { EVENTS, findEvent, type EventEntry } from "@shared/events";

import { CONTENT, type JourneyContent, type JourneyDay } from "./content";

export type { JourneyDay };
/** One campaign from the shared list, with what someone does in it. */
export type Journey = EventEntry & JourneyContent;

export const SEVEN_DAYS_SLUG = "7-days-of-quran";

export const JOURNEYS: readonly Journey[] = EVENTS.map((event) => ({ ...event, ...CONTENT[event.slug] }));

/** Null for anything that is not ours. */
export function findJourney(slug: unknown): Journey | null {
  const event = findEvent(slug);
  return event ? (JOURNEYS.find((row) => row.slug === event.slug) ?? null) : null;
}

export const journeyHref = (slug: string) => `/events/${slug}` as const;
export const canJoin = (journey: Journey) => journey.content === "ready" && journey.days.length > 0;
/** "Day 3", "Night 3". */
export const partName = (journey: Journey, day: number) => `${journey.unit} ${day}`;
