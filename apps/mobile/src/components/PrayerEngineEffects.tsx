import { prayerRefreshAt } from "@shared/prayer-refresh";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useReducer } from "react";
import { AppState } from "react-native";

import { prayerTodayQueryKey, usePrayerToday } from "../api/hooks/usePrayerToday";
import { readMobilePrayerLocationPrefs } from "../lib/mobile-prayer-prefs";
import { readMobileReminderPrefs } from "../lib/prayer-reminder-storage";
import { prayerDataMarkSynced, prayerDataShouldInvalidate } from "../lib/prayer-stale";
import { getNotificationPermissionStatus } from "../lib/notifications/permissions";
import {
  subscribePrayerNotificationSchedule,
} from "../lib/notifications/prayer-schedule-signal";
import { rescheduleLocalPrayerNotifications } from "../lib/notifications/prayer-scheduler";

function usePrayerPrefsTick(): number {
  const [v, rerender] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribePrayerNotificationSchedule(rerender), []);
  return v;
}

/**
 * Foreground staleness probe + rebuilt calm local salah notifications driven by Expo.
 */
export function PrayerEngineEffects() {
  const qc = useQueryClient();
  const { data, isFetching, isSuccess, dataUpdatedAt, errorUpdatedAt } = usePrayerToday();
  const tick = usePrayerPrefsTick();

  useEffect(() => {
    if (isFetching || !(dataUpdatedAt || errorUpdatedAt)) return;
    const epoch = data?.ok ? data.schedule.nextAtEpochMs : null;
    const updated = Math.max(dataUpdatedAt, errorUpdatedAt);
    const due = prayerRefreshAt(updated, epoch);
    let active = true;
    let running = false;
    const check = async () => {
      if (!active || running || AppState.currentState === "background") return;
      running = true;
      try {
        const prefs = await readMobilePrayerLocationPrefs();
        const changed = await prayerDataShouldInvalidate(prefs);
        if (active && (changed || !data?.ok || Date.now() >= due)) {
          await qc.invalidateQueries({ queryKey: prayerTodayQueryKey }, { cancelRefetch: false });
        }
      } finally { running = false; }
    };
    const timer = setTimeout(() => void check(), Math.max(0, due - Date.now()));
    const sub = AppState.addEventListener("change", state => {
      if (state === "active") void check();
    });
    return () => { active = false; clearTimeout(timer); sub.remove(); };
  }, [qc, data, dataUpdatedAt, errorUpdatedAt, isFetching]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (isFetching || !isSuccess) return;
      if (!data || !("ok" in data) || !data.ok) return;
      if (cancelled) return;
      const prefs = await readMobilePrayerLocationPrefs();
      await prayerDataMarkSynced(prefs);

      const rem = await readMobileReminderPrefs();
      const granted = (await getNotificationPermissionStatus()) === "granted";
      await rescheduleLocalPrayerNotifications({
        today: data,
        prefs,
        reminder: rem,
        permissionGranted: granted,
      });
    })();

    void tick;

    return () => {
      cancelled = true;
    };
  }, [data, tick, isFetching, isSuccess]);

  return null;
}
