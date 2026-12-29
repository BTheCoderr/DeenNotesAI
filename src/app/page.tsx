import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { DeenNotesMark } from "@/components/brand/DeenNotesMark";
import { AppStoreCta } from "@/components/marketing/AppStoreCta";
import { LandingDemoMedia } from "@/components/marketing/LandingDemoMedia";
import { PhoneScreen } from "@/components/marketing/PhoneScreen";
import { SiteFooterNav } from "@/components/marketing/SiteFooterNav";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { SHOWS_UPCOMING_APP } from "@/lib/app-download";
import { FREE_FEATURES, PLUS_FEATURES } from "@/lib/plus";
import { getSiteUrl } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: `${getSiteUrl()}/` },
};

const STORIES = [
  {
    title: "Write beside the ayah",
    body: "Tap an ayah and answer one question: what stayed with you? Your words stay next to it, ready when you come back to that page.",
    src: "/screens/ayah.jpg",
    alt: "The iPhone app open at Ash-Sharh 94:5, with a short personal reflection written below the translation.",
  },
  {
    title: "Know how long until the next prayer",
    body: "Today’s five prayers rise and fall along one arch. Choose your city or use your location, and set a reminder for the ones you want.",
    src: "/screens/prayer.jpg",
    alt: "The Prayer screen, showing the next prayer inside a gold arch and the day’s times listed below.",
  },
  {
    title: "Keep the khutbah after Friday",
    body: "Record on your phone and mark the moment something reaches you. Later, go straight back to it. Recording is part of Plus.",
    src: "/screens/recording.jpg",
    alt: "The khutbah recording screen, with a running timer, a sound wave and two marked moments.",
  },
] as const;

const QUESTIONS = [
  {
    q: "Do I need an account?",
    a: SHOWS_UPCOMING_APP
      ? "You need a free account for AI reflections and for saving notes on the web. With the next update, the iPhone app lets you read the Quran, see prayer times and write notes without one."
      : "Not to read the Quran, see prayer times or write notes in the iPhone app. You need a free account for AI reflections and for using DeenNotes on the web.",
  },
  {
    q: "What does the AI do?",
    a: "It takes notes you wrote and shapes them into a summary, reminders and questions to think about. It can be wrong, and it does not give fatwas. For rulings, ask a scholar you trust.",
  },
  {
    q: "How do I get Plus?",
    a: "Open DeenNotes on your iPhone and choose Plus. The App Store shows the price, and any free trial you can use, before you agree to anything. You can cancel there at any time.",
  },
] as const;

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-12 sm:px-8 md:grid-cols-[1.15fr_1fr] md:gap-16 md:py-20">
          <div>
            <h1 className="text-balance font-display text-[2.75rem] leading-[1.05] text-accent sm:text-6xl lg:text-7xl">
              Keep what stayed with you.
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-ink">
              Read the Quran, follow your prayer times, and write down the ayah
              or the khutbah line you don’t want to lose.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <AppStoreCta />
              <Link
                href="/signup"
                className="inline-flex min-h-[54px] items-center justify-center rounded-full px-6 font-medium text-accent hover:underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                Or start on the web
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted">
              {SHOWS_UPCOMING_APP
                ? "Free to download. This page shows our next update, coming soon. Until then, the App Store has the current version."
                : "Free to download. No account needed to begin."}
            </p>
            <div className="mt-10 hidden items-center gap-5 border-t border-line pt-8 md:flex">
              <Image
                src="/app-store-qr.svg"
                alt="QR code that opens DeenNotes AI in the App Store"
                width={96}
                height={96}
                unoptimized
              />
              <p className="max-w-[15rem] text-sm leading-relaxed text-muted">
                On a computer? Point your iPhone camera here to open the App Store.
              </p>
            </div>
          </div>
          <div className="flex justify-center">
            <PhoneScreen
              priority
              src="/screens/today.jpg"
              alt="The Today screen of the iPhone app: the next prayer, the ayah where you stopped reading, and a button to resume."
            />
          </div>
        </section>

        {STORIES.map((story, i) => (
          <section key={story.src} className="border-t border-line">
            <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 sm:px-8 md:grid-cols-2 md:gap-16 md:py-20">
              <div className={i % 2 === 0 ? "md:order-2" : undefined}>
                <h2 className="text-balance font-display text-3xl leading-tight text-accent sm:text-[2.6rem]">
                  {story.title}
                </h2>
                <p className="mt-5 max-w-[30rem] text-lg leading-relaxed text-ink">
                  {story.body}
                </p>
              </div>
              <div className="flex justify-center">
                <PhoneScreen src={story.src} alt={story.alt} />
              </div>
            </div>
          </section>
        ))}

        <LandingDemoMedia className="px-5 pb-16" />

        <section id="plus" className="border-t border-line">
          <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 md:py-20">
            <h2 className="font-display text-3xl leading-tight text-accent sm:text-[2.6rem]">
              Free for everyday use. Plus when you want more.
            </h2>
            <div className="mt-10 grid gap-10 md:grid-cols-2 md:gap-16">
              <Plan title="Free" items={FREE_FEATURES} />
              <Plan title="DeenNotes Plus" items={PLUS_FEATURES} gold />
            </div>
            <p className="mt-8 max-w-[40rem] text-sm leading-relaxed text-muted">
              You join Plus inside the iPhone app. The App Store shows the
              current price before you subscribe.
            </p>
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 md:py-20">
            <h2 className="font-display text-3xl leading-tight text-accent sm:text-[2.6rem]">
              Before you start
            </h2>
            <dl className="mt-8 divide-y divide-line border-y border-line">
              {QUESTIONS.map(({ q, a }) => (
                <div key={q} className="py-6">
                  <dt className="font-display text-xl text-ink">{q}</dt>
                  <dd className="mt-2 leading-relaxed text-muted">{a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="bg-accent text-onAccent">
          <div className="mx-auto flex max-w-3xl flex-col items-center px-5 py-16 text-center sm:px-8 md:py-24">
            <DeenNotesMark tone="onAccent" className="h-20 w-auto" />
            <h2 className="mt-8 text-balance font-display text-4xl leading-tight sm:text-5xl">
              Start with one ayah today.
            </h2>
            <AppStoreCta tone="onAccent" className="mt-8" />
            <Link
              href="/signup"
              className="mt-3 px-4 py-3 text-sm font-medium underline-offset-4 hover:underline"
            >
              Create a free account on the web
            </Link>
          </div>
        </section>
      </main>
      <div className="py-4">
        <SiteFooterNav />
      </div>
    </div>
  );
}

function Plan({
  title,
  items,
  gold,
}: {
  title: string;
  items: readonly string[];
  gold?: boolean;
}) {
  return (
    <div className={gold ? "border-t-2 border-gold pt-6" : "border-t-2 border-accent pt-6"}>
      <h3 className="font-display text-2xl text-ink">{title}</h3>
      <ul className="mt-4 divide-y divide-line">
        {items.map((item) => (
          <li key={item} className="py-3 leading-relaxed text-ink">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
