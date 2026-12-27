"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  readPrayerReminderPreferences,
  selectInAppPrayerReminderLine,
} from "@/lib/prayer/reminder-preferences";
import type { PrayerTodayPayload } from "@/lib/prayer/types";

type Props = {
  learnMoreHref?: string;
  /** The parent supplies its existing schedule or null while loading. */
  reuseTodayPayload: PrayerTodayPayload | null;
};

/**
 * Recompute the reminder from the same schedule as the parent.
 */

export function PrayerReminderStrip({
  learnMoreHref = "/app/prayer/settings",
  reuseTodayPayload,
}: Props) {
  const [line, setLine] = useState<string | null>(null);

  useEffect(() => {
      const tick = () => {
        const reminders = readPrayerReminderPreferences();
        if (!reminders.quietRemindersEnabled || !reuseTodayPayload?.ok) {
          setLine(null);
          return;
        }
        setLine(
          selectInAppPrayerReminderLine({
            nowMs: Date.now(),
            prefs: reminders,
            today: reuseTodayPayload,
          }),
        );
      };
      tick();
      const id = window.setInterval(tick, 30_000);
      return () => window.clearInterval(id);
  }, [reuseTodayPayload]);

  if (!line) return null;

  return (
    <aside
      className="rounded-2xl border border-emerald-950/14 bg-gradient-to-br from-[#FBF9F5] via-[#EEF6F1] to-[#E6EEE9] px-4 py-3 shadow-sm"
      aria-live="polite"
    >
      <p className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-emerald-950/55">
        Quiet reminder
      </p>
      <p className="font-display text-[1.05rem] font-medium text-emerald-950 leading-snug mt-1">
        {line}
      </p>
      <p className="text-[0.7rem] text-muted mt-2 leading-relaxed">
        Help me pause when I get busy —{" "}
        <Link href={learnMoreHref} className="font-semibold text-accent underline-offset-4 hover:underline">
          reminders
        </Link>
      </p>
    </aside>
  );
}
