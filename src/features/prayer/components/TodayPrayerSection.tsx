"use client";

import { prayerRefreshAt } from "@/shared/prayer-refresh";
import { useEffect, useMemo, useState } from "react";

import { buildPrayerFetchQuery, type GeoPosition } from "@/features/prayer/build-prayer-fetch-query";
import { readPrayerPrefs } from "@/lib/browser/prayer-prefs";
import {
  readPrayerReminderPreferences,
  selectInAppPrayerReminderLine,
} from "@/lib/prayer/reminder-preferences";
import {
  cancelWebPrayerNotificationTimers,
  scheduleWebPrayerNotificationTimers,
} from "@/lib/prayer/web-browser-reminders";
import type { PrayerTodayPayload } from "@/lib/prayer/types";

import { QuietReminderBanner } from "@/components/spiritual/QuietReminderBanner";
import { RamadanBanner } from "@/components/spiritual/RamadanBanner";
import { JumuahCardToday } from "@/components/spiritual/JumuahCardToday";

import { PrayerRhythmPanel } from "./PrayerRhythmPanel";

async function fetchGeoCoarse(): Promise<GeoPosition> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (g) => resolve(g),
      () => resolve(null),
      { enableHighAccuracy: false, maximumAge: 120_000, timeout: 8000 },
    );
  });
}

/**
 * Single `/api/prayer/today` fetch for Today: reminder line + moment card + Ramadan / Jumu’ah chrome.
 */

export function TodayPrayerSection() {
  const [data, setData] = useState<PrayerTodayPayload | null>(null);

  useEffect(() => {
    let closed = false;
    let loading = false;
    let due = 0;
    let timer: number | undefined;
    const controller = new AbortController();
    const load = async () => {
      if (closed || loading || document.hidden || Date.now() < due) return;
      loading = true;
      const prefs = readPrayerPrefs();
      let payload: PrayerTodayPayload | null = null;
      try {
        const geo = prefs.useBrowserLocation ? await fetchGeoCoarse() : null;
        if (closed) return;
        const qs = buildPrayerFetchQuery(prefs, geo);
        const res = await fetch(`/api/prayer/today?${qs}`, { cache: "no-store", signal: controller.signal });
        const j = await res.json();
        if (res.ok && j?.ok && j.schedule) payload = j;
      } catch { /* show unavailable state and retry with backoff */ }
      loading = false;
      if (closed) return;
      setData(payload);
      due = prayerRefreshAt(Date.now(), payload?.schedule.nextAtEpochMs);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void load(), Math.max(0, due - Date.now()));
      if (payload) scheduleWebPrayerNotificationTimers(readPrayerReminderPreferences(), payload);
      else cancelWebPrayerNotificationTimers();
    };
    const resume = () => void load();
    void load();
    document.addEventListener("visibilitychange", resume);
    return () => {
      closed = true;
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      cancelWebPrayerNotificationTimers();
    };
  }, []);

  /* Recompute polite line periodically */

  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const lineLive = useMemo(() => {
    void tick;
    if (!data?.ok) return null;
    return selectInAppPrayerReminderLine({
      nowMs: Date.now(),
      prefs: readPrayerReminderPreferences(),
      today: data,
    });
  }, [data, tick]);

  return (
    <div className="space-y-5">
      <QuietReminderBanner message={lineLive} />
      <PrayerRhythmPanel data={data} />
      {data?.ok && data.isRamadanDay ? <RamadanBanner ramadanDay={data.ramadanDay} /> : null}
      {data?.ok ? <JumuahCardToday /> : null}
    </div>
  );
}
