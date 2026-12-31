import Link from "next/link";

import { EventArt } from "@/components/events/EventArt";
import { EventWhen } from "@/components/events/EventWhen";
import { SiteFooterNav } from "@/components/marketing/SiteFooterNav";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { publicPageMeta } from "@/lib/site";
import { eventPath, eventsInOrder, type EventEntry } from "@/shared/events";

/** Looked at again every hour, so what is on now moves to the top by itself. */
export const revalidate = 3600;
export const metadata = publicPageMeta("/events", "Journeys", "Free guided times with the Quran, at your own pace: seven days of reflection, a companion for Ramadan, a month of gratitude and more.");

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent";

export default function EventsPage() {
  const { active, upcoming, ended } = eventsInOrder(Date.now());
  const [first, ...rest] = [...active, ...upcoming, ...ended];
  const others: [string, EventEntry[]][] = [
    ["On now", rest.filter((row) => active.includes(row))],
    ["Coming up", rest.filter((row) => upcoming.includes(row))],
    ["Still open in the app", rest.filter((row) => ended.includes(row))],
  ];
  return (
    <div className="min-h-dvh bg-background">
      <SiteHeader />
      <main>
        <header className="mx-auto max-w-6xl px-5 pb-10 pt-12 sm:px-8 md:pt-20">
          <h1 className="text-balance font-display text-[2.75rem] leading-[1.05] text-accent sm:text-6xl">Journeys</h1>
          <p className="mt-5 max-w-[36rem] text-lg leading-relaxed text-ink">Small guided times with the Quran, at your own pace. Join on any day. Every one of them is free.</p>
        </header>

        <section aria-labelledby="first" className="bg-accent text-onAccent">
          <Link href={eventPath(first.slug)} className="mx-auto grid max-w-6xl items-center gap-0 md:grid-cols-2 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-onAccent">
            <EventArt event={first} shape="card" sizes="(min-width: 768px) 50vw, 100vw" priority />
            <div className="px-5 py-10 sm:px-8 md:px-14">
              <h2 id="first" className="text-balance font-display text-4xl leading-tight sm:text-5xl">{first.title}</h2>
              <p className="mt-4 text-lg leading-relaxed">{first.short}</p>
              <EventWhen slug={first.slug} full className="mt-4 leading-relaxed text-gold" />
            </div>
          </Link>
        </section>

        {others.map(([title, rows]) =>
          rows.length ? (
            <section key={title} className="mx-auto max-w-6xl px-5 pt-14 sm:px-8 md:pt-20">
              <h2 className="font-display text-3xl text-accent">{title}</h2>
              <ul className="mt-6 divide-y divide-line border-y border-line">
                {rows.map((event) => (
                  <li key={event.slug}>
                    <Link href={eventPath(event.slug)} className={`group grid items-center gap-x-8 gap-y-4 py-6 sm:grid-cols-[13rem_1fr_auto] ${focus}`}>
                      <EventArt event={event} shape="card" sizes="(min-width: 640px) 208px, 100vw" />
                      <span>
                        <span className="block font-display text-2xl text-ink group-hover:text-accent">{event.title}</span>
                        <span className="mt-1 block leading-relaxed text-muted">{event.short}</span>
                      </span>
                      <EventWhen slug={event.slug} className="text-sm text-goldText sm:text-right" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null,
        )}
        <p className="mx-auto max-w-6xl px-5 pb-16 pt-8 text-sm leading-relaxed text-muted sm:px-8">Dates are for the events and use New York time. Inside the app, Ramadan follows the prayer calendar for your own city. Calculated dates can differ from local moon sighting.</p>
      </main>
      <div className="py-4"><SiteFooterNav /></div>
    </div>
  );
}
