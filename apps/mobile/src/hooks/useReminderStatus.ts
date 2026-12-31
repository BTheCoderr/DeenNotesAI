import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { getNotificationPermissionStatus, remindersSetThrough, subscribePrayerNotificationSchedule } from "../lib/notifications";

type Status = { permission: string | null; through: string | null };

/** Whether reminders can arrive, and how far ahead they are set. Looks again when coming back from Settings. */
export function useReminderStatus(enabled: boolean): Status {
  const [status, setStatus] = useState<Status>({ permission: null, through: null });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const look = async () => {
      try {
        const [permission, day] = await Promise.all([getNotificationPermissionStatus(), remindersSetThrough()]);
        const through = day ? new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" }) : null;
        if (alive) setStatus({ permission, through });
      } catch {
        if (alive) setStatus({ permission: null, through: null });
      }
    };
    // Setting a week of reminders takes a moment, so look once now and once after.
    const soon = () => {
      void look();
      timers.add(setTimeout(() => void look(), 2500));
    };
    soon();
    const stop = subscribePrayerNotificationSchedule(soon);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") soon();
    });
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      stop();
      sub.remove();
    };
  }, [enabled]);
  return status;
}
