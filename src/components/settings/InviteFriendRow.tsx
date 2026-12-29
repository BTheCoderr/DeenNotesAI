"use client";

import { useState } from "react";

/** Share or copy app link; never a dead control. */

export function InviteFriendRow() {
  const label = "Invite a friend";
  const [hint, setHint] = useState<string | null>(null);

  async function onInvite() {
    // The home page works for everyone; /app would ask a new person to sign in.
    const url = window.location.origin;

    const sharePayload = {
      title: "DeenNotes",
      text: "I use DeenNotes to read Quran, follow prayer times and keep notes from khutbahs.",
      url,
    };
    setHint(null);

    try {
      if (navigator.share) {
        await navigator.share(sharePayload);
        return;
      }
    } catch {
      /* dismissed */
    }

    try {
      await navigator.clipboard.writeText(`${sharePayload.text}\n${url}`);
      setHint("Invite link copied.");
    } catch {
      setHint(`Paste this invite link: ${url}`);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => void onInvite()}
        className="flex w-full items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-4 py-3.5 text-left shadow-sm transition hover:border-accent/25"
      >
        <span className="font-semibold text-ink">{label}</span>
        <span className="text-accent text-xs font-semibold shrink-0">Share link</span>
      </button>
      {hint ? (
        <p className="text-xs text-muted leading-relaxed px-1">{hint}</p>
      ) : null}
    </div>
  );
}
