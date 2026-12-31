import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EventActions } from "@/components/events/EventActions";
import { EventArt } from "@/components/events/EventArt";
import { EventShare } from "@/components/events/EventShare";
import { EventWhen } from "@/components/events/EventWhen";
import { SiteFooterNav } from "@/components/marketing/SiteFooterNav";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { getSiteUrl, publicPageMeta } from "@/lib/site";
import { EVENTS, eventPath, findEvent, websiteEventUrl, type EventEntry } from "@/shared/events";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => EVENTS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = findEvent((await params).slug);
  if (!event) return {};
  const meta = publicPageMeta(eventPath(event.slug), event.title, `${event.short} ${event.long}`);
  if (!event.artwork) return meta;
  const image = { url: event.artwork.card, width: 1600, height: 900, alt: event.artwork.alt };
  return { ...meta, openGraph: { ...meta.openGraph, images: [image] }, twitter: { ...meta.twitter, images: [image.url] } };
}

const SEASONAL = new Set(["prepare-for-ramadan", "ramadan-companion", "last-ten-nights", "after-ramadan"]);

function questions(event: EventEntry): { q: string; a: string }[] {
  return [
    { q: "Does it cost anything?", a: "No. The whole journey is free, and you don’t need DeenNotes Plus for any part of it." },
    { q: "Do I need an account?", a: "No. You can join as a guest, and what you write is kept on your phone. An account is only needed for things like AI reflections, which are not part of a journey." },
    { q: "What if I join late or skip a few days?", a: "Nothing is lost. The next page waits for you, and you can finish long after the event has ended. There is no streak." },
    { q: "Who can read what I write?", a: "Only you. Your reflections are never on this website, and nothing is shared unless you choose to share it." },
    ...(SEASONAL.has(event.slug)
      ? [{ q: "When does Ramadan begin in the app?", a: "The dates on this page are for the event. In the app, times and days follow the prayer calendar for your city, and you can correct the Hijri date by hand. Calculated dates can differ from local moon sighting, so please follow your community." }]
      : []),
  ];
}

export default async function EventPage({ params }: Props) {
  const event = findEvent((await params).slug);
  if (!event) notFound();
  const heading = "font-display text-3xl leading-tight text-accent sm:text-[2.6rem]";
  return (
    <div className="min-h-dvh bg-background">
      <SiteHeader />
      <main>
        <section className="bg-accent text-onAccent">
          <div className="mx-auto grid max-w-6xl items-stretch md:grid-cols-[1.1fr_0.9fr]">
            <EventArt event={event} shape="card" sizes="100vw" priority className="md:hidden" />
            <div className="flex flex-col justify-center px-5 py-10 sm:px-8 md:py-20 md:pr-14">
              <h1 className="text-balance font-display text-[2.6rem] leading-[1.06] sm:text-6xl">{event.title}</h1>
              <p className="mt-5 max-w-[30rem] text-xl leading-relaxed">{event.short}</p>
              <EventWhen slug={event.slug} full className="mt-5 leading-relaxed text-gold" />
              <div className="mt-8"><EventActions slug={event.slug} /></div>
            </div>
            <EventArt event={event} shape="tall" sizes="45vw" priority className="hidden aspect-auto min-h-[34rem] md:flex" />
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-2 md:gap-16 md:py-20">
          <p className="text-pretty font-display text-2xl leading-relaxed text-ink sm:text-[1.75rem]">{event.long}</p>
          <div>
            <h2 className="font-display text-2xl text-accent">What you will find</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {event.includes.map((item) => <li key={item} className="py-4 leading-relaxed text-ink">{item}</li>)}
            </ul>
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 md:py-20">
            <h2 className={heading}>Invite someone</h2>
            <p className="mt-4 leading-relaxed text-muted">Send this page to a friend, or take the journey as a family.</p>
            <div className="mt-4"><EventShare slug={event.slug} url={websiteEventUrl(event, getSiteUrl())} /></div>
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 md:py-20">
            <h2 className={heading}>Before you join</h2>
            <div className="mt-8 divide-y divide-line border-y border-line">
              {questions(event).map(({ q, a }) => (
                <details key={q} className="group">
                  <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-4 font-display text-xl text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
                    {q}
                    <span aria-hidden className="text-2xl text-goldText group-open:rotate-45 motion-safe:transition-transform">+</span>
                  </summary>
                  <p className="pb-6 leading-relaxed text-muted">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 md:py-20">
            <h2 className={heading}>Other journeys</h2>
            <ul className="mt-8 grid gap-8 sm:grid-cols-3">
              {event.related.map((slug) => findEvent(slug)!).map((other) => (
                <li key={other.slug}>
                  <Link href={eventPath(other.slug)} className="group block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
                    <EventArt event={other} shape="card" sizes="(min-width: 640px) 33vw, 100vw" />
                    <span className="mt-4 block font-display text-2xl text-ink group-hover:text-accent">{other.title}</span>
                    <EventWhen slug={other.slug} className="mt-1 text-sm text-goldText" />
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/events" className="mt-8 inline-flex min-h-[44px] items-center font-medium text-accent underline-offset-4 hover:underline">See all journeys</Link>
          </div>
        </section>
      </main>
      <div className="py-4"><SiteFooterNav /></div>
    </div>
  );
}
