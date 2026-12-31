"use client";

import { eventDate, eventDates, eventMoment, eventPhase, findEvent } from "@/shared/events";

import { useNow } from "./useNow";

const DAY = 86_400_000;

function until(ms: number): string {
  const days = Math.floor(ms / DAY);
  if (days >= 2) return `in ${days} days`;
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 2) return `in ${hours} hours`;
  return "very soon";
}

/** The dates, and where today falls. A countdown shows only in the last two weeks, and there is never one to an ending. */
export function EventWhen({ slug, className, full }: { slug: string; className?: string; full?: boolean }) {
  const now = useNow();
  const event = findEvent(slug)!;
  const dates = eventDates(event);
  let note = "";
  if (now !== null) {
    const phase = eventPhase(event, now);
    const left = eventMoment(event.starts) - now;
    note = phase === "active" ? `On now, until ${eventDate(eventMoment(event.ends) - 1)}` : phase === "ended" ? "This event has ended. The journey stays open in the app." : left <= 14 * DAY ? `Begins ${until(left)}` : `Begins ${eventDate(eventMoment(event.starts))}`;
  }
  return (
    <p className={className}>
      <span>{dates}</span>
      {note && full ? <span className="block">{note}</span> : null}
    </p>
  );
}
