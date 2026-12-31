import * as Notifications from "expo-notifications";

import { prayerReminderChannel } from "./prayer-scheduler";

const ID = "deen-prayer-test";
export const TEST_REMINDER_SECONDS = 5;

/** One harmless reminder, so someone can see and hear exactly what a prayer reminder does on their phone. */
export async function sendTestReminder(sound: boolean): Promise<void> {
  const channelId = await prayerReminderChannel(sound);
  await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: { title: "Test reminder", body: "This is how a prayer reminder looks. It is not a prayer time.", sound: sound ? "default" : false, data: { deenTestReminder: true, sound } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: TEST_REMINDER_SECONDS, repeats: false, ...(channelId ? { channelId } : {}) },
  });
}
