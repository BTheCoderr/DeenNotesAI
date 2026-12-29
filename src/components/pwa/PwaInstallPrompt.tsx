"use client";

import { useEffect, useState } from "react";

import { AppStoreCta } from "@/components/marketing/AppStoreCta";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice?: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/**
 * On iPhone and iPad this points to the App Store. Elsewhere, Chromium may offer a home screen shortcut.
 */

export function PwaInstallPrompt() {
  const [event, setEvent] = useState<InstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return typeof window !== "undefined" &&
        sessionStorage.getItem("deennotes.pwa.install.dismissed") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const standalone =
      typeof window !== "undefined" &&
      (window.matchMedia("(display-mode: standalone)").matches ||
        // iOS standalone PWA
        Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone));

    if (standalone || dismissed) return;

    const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
    const isIos = /iphone|ipad|ipod/i.test(ua);

    const onBip = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallPromptEvent);
      setIosHint(false);
    };
    window.addEventListener("beforeinstallprompt", onBip);

    if (isIos) setIosHint(true);

    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, [dismissed]);

  if (dismissed) return null;
  if (!event && !iosHint) return null;

  async function promptInstall() {
    if (!event) return;
    try {
      await event.prompt?.();
      await event.userChoice;
    } catch {
      /* noop */
    }
    setEvent(null);
    try {
      sessionStorage.setItem("deennotes.pwa.install.dismissed", "1");
    } catch {
      /* noop */
    }
    setDismissed(true);
  }

  function dismiss() {
    try {
      sessionStorage.setItem("deennotes.pwa.install.dismissed", "1");
    } catch {
      /* noop */
    }
    setDismissed(true);
  }

  return (
    <aside className="mb-6 rounded-[20px] bg-recessed px-5 py-5 text-ink">
      <p className="font-display text-xl text-accent">
        {event ? "Keep DeenNotes close" : "DeenNotes is on your iPhone too"}
      </p>
      <p className="mt-2 leading-relaxed text-ink">
        {event
          ? "Add it to your home screen to open it like an app."
          : "The app adds prayer reminders, the Qibla and khutbah recording. Sign in with this same account."}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {event ? (
          <button
            type="button"
            onClick={() => void promptInstall()}
            className="min-h-[48px] rounded-full bg-accent px-6 font-display text-onAccent hover:bg-accent-hover"
          >
            Add to home screen
          </button>
        ) : (
          <AppStoreCta />
        )}
        <button
          type="button"
          onClick={dismiss}
          className="min-h-[48px] px-4 text-sm font-medium text-accent hover:underline"
        >
          Not now
        </button>
      </div>
    </aside>
  );
}
