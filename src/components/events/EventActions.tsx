"use client";

import { useEffect, useRef, useState } from "react";

import { APP_STORE_URL, SHOWS_UPCOMING_APP } from "@/lib/app-download";
import { appListingUrl, appStoreDestination, findEvent, mobileEventUrl } from "@/shared/events";

import { useNow } from "./useNow";

const button =
  "inline-flex min-h-[54px] items-center justify-center rounded-full px-8 font-display text-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-onAccent";

/** Join sends people to the App Store. Open tries the installed app once and never sends anyone back and forth. */
export function EventActions({ slug }: { slug: string }) {
  const event = findEvent(slug)!;
  const now = useNow();
  const destination = now === null ? appListingUrl : appStoreDestination(event, now);
  const store = destination === appListingUrl ? APP_STORE_URL : destination;
  const [stuck, setStuck] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function open() {
    setStuck(false);
    clearTimeout(timer.current);
    // If this page is still in front a moment later, the app did not open.
    timer.current = setTimeout(() => document.visibilityState === "visible" && setStuck(true), 1800);
  }

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <a href={store} target="_blank" rel="noopener noreferrer" className={`${button} bg-onAccent text-accent hover:bg-mint`}>
          Join the journey
        </a>
        {SHOWS_UPCOMING_APP ? null : (
          <a href={mobileEventUrl(event)} onClick={open} className={`${button} border border-onAccent text-onAccent hover:bg-accent-hover`}>
            Open in DeenNotes
          </a>
        )}
      </div>
      <p className="mt-4 max-w-[30rem] text-sm leading-relaxed" role="status">
        {stuck ? (
          <>DeenNotes did not open. If it is not on this iPhone yet, choose Join the journey.</>
        ) : SHOWS_UPCOMING_APP ? (
          <>Free, with or without an account. Journeys arrive with the next version of the iPhone app, coming soon.</>
        ) : (
          <>Free, with or without an account. On iPhone and iPad.</>
        )}
      </p>
    </div>
  );
}
