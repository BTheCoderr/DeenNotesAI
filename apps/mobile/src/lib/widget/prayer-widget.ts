import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";

import type { PrayerTodayPayload } from "../../api/types";
import { liveActivitySupport } from "../live-activity/runtime";
import type { MobilePrayerLocationPrefs } from "../mobile-prayer-prefs";
import { upcomingDays } from "../prayer/upcoming-days";
import { prayerTimeline } from "./prayer-timeline";

let latest = 0;

/** Gives the Home Screen widget the coming week. Does nothing where there are no widgets. */
export async function refreshPrayerWidget(today: PrayerTodayPayload, prefs: MobilePrayerLocationPrefs | null): Promise<void> {
  if (!liveActivitySupport().supported) return;
  const request = ++latest;
  const days = await upcomingDays(today, prefs);
  const widget = (await import("../../widgets/NextPrayerWidget")).default;
  // A newer city or setting is already on its way.
  if (request !== latest) return;
  widget.updateTimeline(
    prayerTimeline(days, { now: Date.now(), place: prefs?.city?.trim() ?? "", timeZone: today.timezone, hour12: prefs?.timeFormat === "12" ? true : prefs?.timeFormat === "24" ? false : undefined }),
  );
}

/** Earlier versions kept a copy of the reading place and visits for a widget that never came. Nothing reads it. */
export async function removeOldWidgetCopy(): Promise<void> {
  const base = FileSystem.documentDirectory;
  const results = await Promise.allSettled([
    AsyncStorage.multiRemove(["deennotes.mobile.widgetSnapshot.v1", "deennotes.mobile.prefs.widget.v1", "deennotes.mobile.prefs.continuity.v1", "deennotes.mobile.continuity.visits.v1"]),
    base ? FileSystem.deleteAsync(`${base}deennotes_widget_snapshot.json`, { idempotent: true }) : Promise.resolve(),
  ]);
  if (results.some((result) => result.status === "rejected")) throw new Error("Widget cleanup incomplete");
}
