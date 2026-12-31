"use client";

import { useState, useSyncExternalStore } from "react";

import { findEvent, inviteText } from "@/shared/events";

const link = "inline-flex min-h-[44px] items-center font-medium text-accent underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";
const never = () => () => {};

/** Shares the public page only. Nothing is posted anywhere until the person does it in the other app. */
export function EventShare({ slug, url }: { slug: string; url: string }) {
  const event = findEvent(slug)!;
  const text = inviteText(event);
  const canShare = useSyncExternalStore(never, () => typeof navigator.share === "function", () => false);
  const [said, setSaid] = useState("");
  const both = encodeURIComponent(`${text} ${url}`);

  async function share() {
    try {
      await navigator.share({ title: event.title, text, url });
    } catch {
      /* Closing the share menu is not an error. */
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setSaid("Link copied");
    } catch {
      setSaid(`Copy this link: ${url}`);
    }
  }

  const places = [
    ["WhatsApp", `https://wa.me/?text=${both}`],
    ["Messages", `sms:?&body=${both}`],
    ["X", `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`],
  ] as const;
  return (
    <div>
      <ul className="flex flex-wrap gap-x-7 gap-y-1">
        {canShare ? <li><button type="button" onClick={() => void share()} className={link}>Share</button></li> : null}
        <li><button type="button" onClick={() => void copy()} className={link}>Copy link</button></li>
        {places.map(([name, href]) => (
          <li key={name}>
            <a href={href} target={href.startsWith("sms:") ? undefined : "_blank"} rel="noopener noreferrer" className={link}>{name}</a>
          </li>
        ))}
        {event.artwork ? <li><a href={event.artwork.tall} download={`DeenNotes-${event.slug}.jpg`} className={link}>Save the picture</a></li> : null}
      </ul>
      <p role="status" className="mt-1 min-h-6 break-words text-sm text-muted">{said}</p>
    </div>
  );
}
