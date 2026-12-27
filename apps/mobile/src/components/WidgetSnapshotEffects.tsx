import { subscribeWidgetChange } from "../lib/widget-change";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { useChapters } from "../api/hooks/useChapters";
import { clearWidgetSnapshot } from "../lib/widget-snapshot";
import { usePrayerToday } from "../api/hooks/usePrayerToday";
import { useMobileSession } from "../hooks/useMobileSession";
import { readContinuityPreferences } from "../lib/continuity-prefs-storage";
import { recordContinuityVisit, returnedToday } from "../lib/continuity-storage";
import { readContinueReading } from "../lib/quran-continue-reading";
import { readWidgetPreferences } from "../lib/widget-prefs-storage";
import {
  buildWidgetSnapshotV1,
  hydrateWidgetSnapshotVerses,
  persistWidgetSnapshot,
} from "../lib/widget-snapshot";



/**
 * Mirrors prayer / Quran / reflections into serialized JSON locally.
 * For in-app previews now; a future WidgetKit target should read shared App Group data.
 */
export function WidgetSnapshotEffects() {
  const { data: prayer } = usePrayerToday();
  const { data: chData } = useChapters();
  const auth = useMobileSession();
  const owner = auth.session?.user.id;

  const [tick, setTick] = useState(0);
  useEffect(() => {
    void clearWidgetSnapshot().catch(() => {});
  }, [owner]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    const refresh = () => {
      if (alive && AppState.currentState !== "background") setTick(t => t + 1);
    };
    // Countdown strings have minute precision. Keep the preview fresh only
    // while foregrounded, and immediately on changes to its local inputs.
    const schedule = () => {
      clearTimeout(timer);
      if (!alive || AppState.currentState === "background") return;
      timer = setTimeout(() => { refresh(); schedule(); }, 60_000 - Date.now() % 60_000);
    };
    const visit = () => { void recordContinuityVisit().then(refresh, refresh); };
    const unsub = subscribeWidgetChange(refresh);
    const sub = AppState.addEventListener("change", state => {
      if (state === "active") { visit(); schedule(); }
      else clearTimeout(timer);
    });
    visit();
    schedule();
    return () => { alive = false; clearTimeout(timer); unsub(); sub.remove(); };
  }, []);

  useEffect(() => {
    if (!auth.ready) return;
    let cancelled = false;

    async function run() {
      const nowMs = Date.now();


      const [wprefs, cprefs, cont, visitToday] = await Promise.all([
        readWidgetPreferences(),
        readContinuityPreferences(),
        readContinueReading(),
        returnedToday(),
      ]);



      const snap = buildWidgetSnapshotV1({
        nowMs,
        prayer,
        chapters: chData?.chapters,
        continueReading: cont,
        recentNote: null,
        widgetPrefs: wprefs,
        continuityPrefs: cprefs,
        visitedTodayResolved: visitToday,
      });
      const hydrated = await hydrateWidgetSnapshotVerses(snap);
      if (cancelled) return;
      await persistWidgetSnapshot(hydrated);
    }

    const timer = setTimeout(() => { void run().catch(() => {}); }, 250);
    return () => {
      clearTimeout(timer);
      cancelled = true;
    };
  }, [prayer, chData?.chapters, auth.ready, owner, tick]);

  return null;
}
