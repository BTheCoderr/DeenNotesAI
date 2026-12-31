import type { PrayerName } from "../../api/types";

import { formatPrayerClock } from "../prayer/prayer-display";
import { prayerTimingToEpochMs } from "../prayer/timing-compute";
import type { DayWindow } from "../prayer/upcoming-days";

/** One of the five, as the widget writes it. */
export type WidgetPrayer = { name: string; time: string; next: boolean };
/** What the Home Screen widget is given. Only prayer times and the city: nothing about the person, their notes or their practice. */
export type PrayerWidgetProps = {
  /** Empty when there is nothing true to show. */
  next: string;
  time: string;
  place: string;
  day: WidgetPrayer[];
  /** Shown in place of a time when `next` is empty. */
  message: string;
};
export type PrayerWidgetEntry = { date: Date; props: PrayerWidgetProps };

const FIVE: PrayerName[] = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

export const NO_CITY: PrayerWidgetProps = { next: "", time: "", place: "", day: [], message: "Open DeenNotes to set your city" };
const RAN_OUT: PrayerWidgetProps = { ...NO_CITY, message: "Open DeenNotes for new prayer times" };

/**
 * A page for now and one for the moment each prayer begins, so the widget is right without the app running.
 * After the last time we know it says so, and never goes on showing an old one.
 */
export function prayerTimeline(days: readonly DayWindow[], opts: { now: number; place: string; timeZone?: string; hour12?: boolean }): PrayerWidgetEntry[] {
  const label = (ms: number) => {
    const { time, period } = formatPrayerClock(ms, opts.timeZone, opts.hour12);
    return [time, period].filter(Boolean).join(" ");
  };
  const all = days
    .flatMap((day, index) => FIVE.flatMap((name) => {
      const at = prayerTimingToEpochMs(day.timingsIso[name], day.timings[name]);
      return at === null ? [] : [{ name, at, index }];
    }))
    .sort((a, b) => a.at - b.at);
  const ahead = all.filter(({ at }) => at > opts.now);
  if (!ahead.length) return [{ date: new Date(opts.now), props: RAN_OUT }];

  const pages = ahead.map((next, i): PrayerWidgetEntry => ({
    date: new Date(i === 0 ? opts.now : ahead[i - 1].at),
    props: {
      next: next.name,
      time: label(next.at),
      place: opts.place,
      day: all.filter(({ index }) => index === next.index).map(({ name, at }) => ({ name, time: label(at), next: name === next.name })),
      message: "",
    },
  }));
  return [...pages, { date: new Date(ahead[ahead.length - 1].at), props: RAN_OUT }];
}
