import * as Notifications from "expo-notifications";
import { AndroidImportance, AndroidNotificationVisibility } from "expo-notifications";
import { Platform } from "react-native";

import type { PrayerName, PrayerTodayPayload } from "../../api/types";

import type { MobilePrayerLocationPrefs } from "../mobile-prayer-prefs";
import type { MobileReminderPrefsState } from "../prayer-reminder-storage";
import { prayerPrefsFingerprint } from "../prayer-stale";

import { toIsoDate, weekdayForYmd, type CalendarYmd } from "../prayer/calendar-month";
import { EXTRA_DAYS, addDays, prayerInstant, upcomingDays } from "../prayer/upcoming-days";

const SILENT_CHANNEL = "deen-prayer-calm";
const SOUND_CHANNEL = "deen-prayer-sound";

/** Android fixes a channel's sound when it is made, so the silent and the sounding reminders each have their own. */
export async function prayerReminderChannel(sound: boolean): Promise<string | undefined> {
  if (Platform.OS !== "android") return undefined;
  const id = sound ? SOUND_CHANNEL : SILENT_CHANNEL;
  await Notifications.setNotificationChannelAsync(id, {
    name: sound ? "Prayer (with sound)" : "Prayer (calm)",
    importance: AndroidImportance.DEFAULT,
    sound: sound ? "default" : null,
    vibrationPattern: [],
    bypassDnd: false,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
  return id;
}

type ReminderData = { deenPrayerReminder?: unknown; date?: unknown; settings?: unknown };

/** Clears our prayer reminders, except any that `keep` says are still right. */
export async function cancelPrayerReminderNotifications(keep?: (data: ReminderData) => boolean): Promise<void> {
  const rows = await Notifications.getAllScheduledNotificationsAsync();
  for (const r of rows) {
    const d = r.content.data as ReminderData | undefined;
    if (d?.deenPrayerReminder === true && !keep?.(d)) {
      await Notifications.cancelScheduledNotificationAsync(r.identifier);
    }
  }
}

/** The last day, as YYYY-MM-DD, that has a prayer reminder waiting on this phone. */
export async function remindersSetThrough(): Promise<string | null> {
  const rows = await Notifications.getAllScheduledNotificationsAsync();
  const days = rows.flatMap((row) => {
    const data = row.content.data as ReminderData | undefined;
    return data?.deenPrayerReminder === true && typeof data.date === "string" ? [data.date] : [];
  });
  return days.sort().at(-1) ?? null;
}

const SALAH: { key: keyof MobileReminderPrefsState["prayers"]; name: PrayerName }[] = [
  { key: "fajr", name: "Fajr" },
  { key: "dhuhr", name: "Dhuhr" },
  { key: "asr", name: "Asr" },
  { key: "maghrib", name: "Maghrib" },
  { key: "isha", name: "Isha" },
];

function gentleSalah(prayer: PrayerName, approaching: boolean): { title: string; body: string } {
  if (approaching) {
    switch (prayer) {
      case "Fajr":
        return { title: "Fajr", body: "Fajr is approaching. Rise gently, without rush." };
      case "Dhuhr":
        return {
          title: "Dhuhr",
          body: "Dhuhr is approaching. Pause and come back to the present moment.",
        };
      case "Asr":
        return { title: "Asr", body: "Asr is nearing. Transition with a quiet breath." };
      case "Maghrib":
        return {
          title: "Maghrib",
          body: "Maghrib is approaching. May this moment bring peace.",
        };
      case "Isha":
        return { title: "Isha", body: "Isha is nearing. Gather your heart calmly." };
      default:
        return { title: "Salah", body: "A prayer time is approaching." };
    }
  }
  switch (prayer) {
    case "Fajr":
      return { title: "Fajr", body: "Time for Fajr prayer." };
    case "Dhuhr":
      return { title: "Dhuhr", body: "Time for Dhuhr prayer." };
    case "Asr":
      return { title: "Asr", body: "Time for Asr prayer." };
    case "Maghrib":
      return { title: "Maghrib", body: "Time for Maghrib prayer." };
    case "Isha":
      return { title: "Isha", body: "Time for Isha prayer." };
    default:
      return { title: "Salah", body: "A prayer time has arrived." };
  }
}

function jumuahCopy(approaching: boolean): { title: string; body: string } {
  if (approaching) {
    return {
      title: "Friday",
      body: "Jumu'ah draws near — step away gently and settle your heart.",
    };
  }
  return { title: "Friday", body: "Jumu'ah reminder for today." };
}

type Slot = { date: string; settings: string; sound: boolean; channelId?: string };

async function scheduleAt(when: Date, title: string, body: string, slot: Slot, data: { prayer: string; day: string; kind: string }): Promise<void> {
  if (when.getTime() <= Date.now() + 8_000) return;
  await Notifications.scheduleNotificationAsync({
    // The same prayer on the same day always has the same name, so it can never be set twice.
    identifier: `deen-prayer-${data.prayer}-${slot.date}`,
    content: {
      title,
      body,
      sound: slot.sound ? "default" : false,
      data: { ...data, date: slot.date, settings: slot.settings, sound: slot.sound, deenPrayerReminder: true as const },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: when,
      ...(slot.channelId ? { channelId: slot.channelId } : {}),
    },
  });
}

type RescheduleInput = {
  today: PrayerTodayPayload;
  prefs: MobilePrayerLocationPrefs | null;
  reminder: MobileReminderPrefsState;
  permissionGranted: boolean;
};

let latestRequest = 0;
let queue: Promise<void> = Promise.resolve();

/**
 * Rebuild salah + special reminders across the next 7 days at the prayer location (local scheduling only).
 * Rebuilds run one at a time, and a waiting one is dropped when a newer one arrives, so none are doubled.
 */
export function rescheduleLocalPrayerNotifications(input: RescheduleInput): Promise<void> {
  const request = ++latestRequest;
  const run = queue.then(() => (request === latestRequest ? rebuildReminders(input) : undefined));
  queue = run.catch(() => undefined);
  return run;
}

async function rebuildReminders(input: RescheduleInput): Promise<void> {
  if (!input.permissionGranted) {
    await cancelPrayerReminderNotifications();
    return;
  }

  // Fetch first, so existing reminders stay in place while the network is slow.
  const days = await upcomingDays(input.today, input.prefs);
  const { sound, leadMinutes: lead } = input.reminder;
  const channelId = await prayerReminderChannel(sound);
  const isoOf = (day: CalendarYmd) => toIsoDate(day.year, day.month, day.day);
  const settings = `${prayerPrefsFingerprint(input.prefs)}|${JSON.stringify(input.reminder)}`;
  const known = new Set(days.map((day) => isoOf(day.date)));
  const last = isoOf(addDays(days[0].date, EXTRA_DAYS));
  // A later day we cannot look up now keeps its reminders, as long as the place and settings are the same.
  await cancelPrayerReminderNotifications(
    (data) => data.settings === settings && typeof data.date === "string" && !known.has(data.date) && data.date > isoOf(days[0].date) && data.date <= last,
  );

  for (const day of days) {
    const slotFor: Slot = { date: isoOf(day.date), settings, sound, channelId };
    const isFriday = weekdayForYmd(day.date.year, day.date.month, day.date.day) === 5;
    const isRamadanApprox = day.hijriMonthNum === 9;

    for (const slot of SALAH) {
      if (!input.reminder.prayers[slot.key]) continue;
      // On Friday the Jumu'ah reminder comes at this same minute, so one arrives and not two.
      if (input.reminder.jumuah && isFriday && slot.key === "dhuhr") continue;
      const base = prayerInstant(day, slot.name);
      if (base == null) continue;
      const fireMs = base - lead * 60_000;
      const when = new Date(fireMs);
      const { title, body } = gentleSalah(slot.name, lead > 0);
      await scheduleAt(when, title, body, slotFor, {
        prayer: slot.key,
        day: day.gregorianReadable,
        kind: "salah",
      });
    }

    if (input.reminder.jumuah && isFriday) {
      const dhuhrIso = prayerInstant(day, "Dhuhr");
      if (dhuhrIso != null) {
        const fireMs = dhuhrIso - lead * 60_000;
        const jam = jumuahCopy(lead > 0);
        await scheduleAt(new Date(fireMs), jam.title, jam.body, slotFor, {
          prayer: "jumuah",
          day: day.gregorianReadable,
          kind: "jumuah",
        });
      }
    }

    if (input.reminder.suhoor && isRamadanApprox) {
      const fajrIso = prayerInstant(day, "Fajr");
      if (fajrIso != null) {
        const fireMs = fajrIso - lead * 60_000;
        await scheduleAt(
          new Date(fireMs),
          "Suhoor",
          lead > 0
            ? "Suhoor window is narrowing — hydrate and close your meal calmly."
            : "A quiet moment before Fajr. Close suhoor with ease.",
          slotFor,
          { prayer: "suhoor", day: day.gregorianReadable, kind: "suhoor" },
        );
      }
    }

    if (input.reminder.iftar && isRamadanApprox) {
      const magIso = prayerInstant(day, "Maghrib");
      if (magIso != null) {
        const fireMs = magIso - lead * 60_000;
        await scheduleAt(
          new Date(fireMs),
          "Iftar",
          lead > 0
            ? "Maghrib is almost here — soften your pace toward breaking fast."
            : "Maghrib has arrived. May your iftar be peaceful.",
          slotFor,
          { prayer: "iftar", day: day.gregorianReadable, kind: "iftar" },
        );
      }
    }
  }
}
