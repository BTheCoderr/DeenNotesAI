import { prayerRefreshAt } from "@shared/prayer-refresh";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useReducer } from "react";
import { AppState } from "react-native";

import { prayerTodayQueryKey, usePrayerToday } from "../api/hooks/usePrayerToday";
import { readMobilePrayerLocationPrefs } from "../lib/mobile-prayer-prefs";
import { followTravel } from "../lib/prayer-location";
import { readMobileReminderPrefs } from "../lib/prayer-reminder-storage";
import { prayerDataMarkSynced, prayerDataShouldInvalidate } from "../lib/prayer-stale";
import { getNotificationPermissionStatus } from "../lib/notifications/permissions";
import {
  subscribePrayerNotificationSchedule,
} from "../lib/notifications/prayer-schedule-signal";
import { rescheduleLocalPrayerNotifications } from "../lib/notifications/prayer-scheduler";
import { refreshPrayerWidget, removeOldWidgetCopy } from "../lib/widget/prayer-widget";

function usePrayerPrefsTick(): number {
  const [v, rerender] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribePrayerNotificationSchedule(rerender), []);
  // Notifications may have been allowed again in Settings while the app was away.
  useEffect(() => {
    let last: string | null = null;
    const look = () =>
      void getNotificationPermissionStatus()
        .then((status) => {
          if (last !== null && last !== status) rerender();
          last = status;
        })
        .catch(() => {});
    look();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") look();
    });
    return () => sub.remove();
  }, []);
  return v;
}

/**
 * Foreground staleness probe + rebuilt calm local salah notifications driven by Expo.
 */
export function PrayerEngineEffects() {
  const qc = useQueryClient();
  const { data, isFetching, isSuccess, dataUpdatedAt, errorUpdatedAt } = usePrayerToday();
  const tick = usePrayerPrefsTick();
  useEffect(() => void removeOldWidgetCopy().catch(() => {}), []);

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
        await followTravel().catch(() => false);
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
      // The widget and the reminders do not wait for each other.
      void refreshPrayerWidget(data, prefs).catch(() => {});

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
