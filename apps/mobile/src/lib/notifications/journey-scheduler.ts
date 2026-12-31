import * as Notifications from "expo-notifications";

import type { PlannedReminder } from "../journeys/reminders";
import { prayerReminderChannel } from "./prayer-scheduler";

let queue: Promise<void> = Promise.resolve();
let latest = 0;

/** Makes the phone hold exactly these journey reminders. Prayer reminders are never touched. A waiting run gives way to a newer one. */
export function setJourneyReminders(plan: readonly PlannedReminder[]): Promise<void> {
  const mine = ++latest;
  const run = queue.then(async () => {
    if (mine !== latest) return;
    const allowed = (await Notifications.getPermissionsAsync()).status === "granted";
    for (const row of await Notifications.getAllScheduledNotificationsAsync()) {
      if ((row.content.data as { deenJourney?: unknown } | undefined)?.deenJourney != null) await Notifications.cancelScheduledNotificationAsync(row.identifier);
    }
    if (!allowed || !plan.length) return;
    const channelId = await prayerReminderChannel(false);
    for (const row of plan) {
      if (row.at.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: row.id,
        content: { title: "DeenNotes", body: row.body, sound: false, data: { deenJourney: row.slug } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: row.at, ...(channelId ? { channelId } : {}) },
      });
    }
  });
  queue = run.catch(() => undefined);
  return run;
}

/** The journey a tapped reminder belongs to. */
export function journeyFromResponse(response: Notifications.NotificationResponse | null | undefined): string | null {
  const slug = (response?.notification.request.content.data as { deenJourney?: unknown } | undefined)?.deenJourney;
  return typeof slug === "string" ? slug : null;
}
