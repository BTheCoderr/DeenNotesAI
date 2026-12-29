import { useQuery } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { prayerTodayQueryFromPrefs } from "../../lib/prayer-query";
import { readMobilePrayerLocationPrefs } from "../../lib/mobile-prayer-prefs";
import { cacheKeyForMonth, shouldAcceptMonthResponse } from "../../lib/prayer/calendar-month";
import { readMonthCache, writeMonthCache } from "../../lib/prayer/calendar-cache";
import { friendlyPrayerLocationLabel } from "../../lib/prayer/friendly-location";
import { fetchPrayerMonth } from "../prayer";
import type { PrayerCalendarPayload } from "../types";

export function prayerMonthQueryKey(
  year: number,
  month: number,
  fingerprint = "pending",
) {
  return ["prayer", "month", year, month, fingerprint] as const;
}

type Opts = { year?: number; month?: number; enabled?: boolean };

function prefsFingerprint(stored: Awaited<ReturnType<typeof readMobilePrayerLocationPrefs>>): string {
  if (!stored) return "none";
  return [
    stored.locationMode,
    stored.latitude ?? "",
    stored.longitude ?? "",
    stored.city,
    stored.country,
    stored.region ?? "",
    stored.method,
    stored.school,
    stored.adjustment ?? "",
    stored.timeZone ?? "",
  ].join("|");
}

type StoredPrefs = Awaited<ReturnType<typeof readMobilePrayerLocationPrefs>>;

export function monthCacheKey(stored: StoredPrefs, year: number, month: number): string {
  return cacheKeyForMonth({
    year,
    month,
    location: prefsFingerprint(stored),
    method: stored?.method ?? 2,
    school: stored?.school ?? 0,
    adjustment: stored?.adjustment,
    timeZone: stored?.timeZone,
  });
}

export function usePrayerMonth(opts?: Opts) {
  const now = new Date();
  const y = typeof opts?.year === "number" ? opts.year : now.getFullYear();
  const m = typeof opts?.month === "number" ? opts.month : now.getMonth() + 1;
  const enabled = opts?.enabled ?? true;
  const [fingerprint, setFingerprint] = useState("pending");

  useFocusEffect(
    useCallback(() => {
      void readMobilePrayerLocationPrefs().then((stored) => setFingerprint(prefsFingerprint(stored)));
    }, []),
  );

  return useQuery({
    queryKey: prayerMonthQueryKey(y, m, fingerprint),
    queryFn: async (): Promise<PrayerCalendarPayload> => {
      const requestId = Date.now();
      const stored = await readMobilePrayerLocationPrefs();
      const q = prayerTodayQueryFromPrefs(stored);
      if (!q) {
        throw new Error("Choose a city or enable location to load the calendar.");
      }
      const key = monthCacheKey(stored, y, m);
      try {
        const payload = await fetchPrayerMonth({ ...q, year: y, month: m });
        if (
          !shouldAcceptMonthResponse({
            requestedYear: y,
            requestedMonth: m,
            responseYear: payload.year,
            responseMonth: payload.month,
            requestId,
            latestRequestId: requestId,
          })
        ) {
          throw new Error("Ignored a stale calendar response.");
        }
        const labeled: PrayerCalendarPayload = {
          ...payload,
          locationLabel: friendlyPrayerLocationLabel({
            city: stored?.city,
            region: stored?.region,
            country: stored?.country,
            fallback: payload.locationLabel,
          }),
        };
        await writeMonthCache(key, labeled);
        return labeled;
      } catch (error) {
        const cached = await readMonthCache(key);
        if (cached) {
          return {
            ...cached,
            locationLabel: friendlyPrayerLocationLabel({
              city: stored?.city,
              region: stored?.region,
              country: stored?.country,
              fallback: cached.locationLabel,
            }),
          };
        }
        throw error;
      }
    },
    staleTime: 3_600_000,
    gcTime: 86_400_000,
    enabled: enabled && fingerprint !== "pending",
  });
}
