import { useCallback, useEffect, useRef, useState } from "react";

import type { PRAYER_REMINDER_PRAYERS } from "../contracts/prayer-preferences";
import { requestNotificationPermissions, syncNotificationPermissionRecord } from "../lib/notifications";
import { bumpPrayerNotificationSchedule } from "../lib/notifications/prayer-schedule-signal";
import { readMobileReminderPrefs, writeMobileReminderPrefs, type MobileReminderPrefsState } from "../lib/prayer-reminder-storage";

export type ReminderPrayer = (typeof PRAYER_REMINDER_PRAYERS)[number];

export const REMINDERS_BLOCKED =
  "Notifications are off for DeenNotes, so the reminder was not turned on. You can allow them in iPhone Settings.";

/** Reminder switches. iPhone is asked for permission only when the first one is turned on. */
export function usePrayerReminders() {
  const [prefs, setPrefs] = useState<MobileReminderPrefsState | null>(null);
  const [message, setMessage] = useState("");
  const latest = useRef<MobileReminderPrefsState | null>(null);
  const busy = useRef(false);

  const reload = useCallback(async () => {
    const next = await readMobileReminderPrefs();
    latest.current = next;
    setPrefs(next);
  }, []);

  useEffect(() => {
    let alive = true;
    void readMobileReminderPrefs().then((next) => {
      if (!alive) return;
      latest.current = next;
      setPrefs(next);
    });
    return () => {
      alive = false;
    };
  }, []);

  /** Saves a change. Returns false when permission was refused and nothing changed. */
  const change = useCallback(async (patch: (prev: MobileReminderPrefsState) => MobileReminderPrefsState, turnsOn: boolean) => {
    if (busy.current || !latest.current) return false;
    busy.current = true;
    setMessage("");
    try {
      if (turnsOn) {
        const granted = await requestNotificationPermissions();
        await syncNotificationPermissionRecord();
        if (!granted) {
          setMessage(REMINDERS_BLOCKED);
          return false;
        }
      }
      const next = patch(await readMobileReminderPrefs());
      await writeMobileReminderPrefs(next);
      latest.current = next;
      setPrefs(next);
      bumpPrayerNotificationSchedule();
      return true;
    } catch {
      setMessage("The reminder did not save. Please try again.");
      return false;
    } finally {
      busy.current = false;
    }
  }, []);

  const toggle = useCallback(
    (prayer: ReminderPrayer) => {
      const on = !latest.current?.prayers[prayer];
      return change((prev) => ({ ...prev, prayers: { ...prev.prayers, [prayer]: on } }), on);
    },
    [change],
  );

  return { prefs, message, toggle, change, reload };
}
