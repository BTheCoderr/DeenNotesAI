import { useQuery } from "@tanstack/react-query";

import {
  type MobilePrayerLocationPrefs,
  readMobilePrayerLocationPrefs,
  writeMobilePrayerLocationPrefs,
} from "../../lib/mobile-prayer-prefs";
import { prayerTodayQueryFromPrefs } from "../../lib/prayer-query";
import { friendlyPrayerLocationLabel } from "../../lib/prayer/friendly-location";
import { readMonthCache } from "../../lib/prayer/calendar-cache";
import { localYmd, shiftMonth } from "../../lib/prayer/calendar-month";
import { todayFromMonth } from "../../lib/prayer/live-day";
import { CALCULATION_METHOD_OPTIONS } from "../../lib/prayer/prayer-methods";
import { fetchPrayerToday } from "../prayer";
import { monthCacheKey } from "./usePrayerMonth";

export const prayerTodayQueryKey = ["prayer", "today"] as const;

/** Without a connection, today's times come from the month saved on this phone. */
async function savedToday(stored: MobilePrayerLocationPrefs | null) {
  const now = new Date();
  const { year, month } = localYmd(stored?.timeZone, now);
  const saved = await readMonthCache(monthCacheKey(stored, year, month));
  if (!saved) return null;
  const after = shiftMonth(year, month, 1);
  return todayFromMonth(
    saved,
    now.getTime(),
    {
      methodLabel: CALCULATION_METHOD_OPTIONS.find((row) => row.id === stored?.method)?.label ?? "",
      schoolLabel: stored?.school === 1 ? "Hanafi" : "Standard",
    },
    await readMonthCache(monthCacheKey(stored, after.year, after.month)),
  );
}

export function usePrayerToday() {
  return useQuery({
    queryKey: prayerTodayQueryKey,
    queryFn: async () => {
      const stored = await readMobilePrayerLocationPrefs();
      const q = prayerTodayQueryFromPrefs(stored);
      if (!q) {
        return {
          ok: false as const,
          error: "Choose a city or enable location to see prayer times.",
          code: "NO_LOCATION" as const,
        };
      }
      const res = await fetchPrayerToday(q);
      if (res.ok && res.timezone?.trim()) {
        await writeMobilePrayerLocationPrefs({ timeZone: res.timezone.trim() });
      }
      if (res.ok) {
        return {
          ...res,
          locationLabel: friendlyPrayerLocationLabel({
            city: stored?.city,
            region: stored?.region,
            country: stored?.country,
            fallback: res.locationLabel,
          }),
        };
      }
      return (await savedToday(stored)) ?? res;
    },
    staleTime: 15 * 60_000,
    gcTime: 86_400_000,
    refetchOnMount: true,
  });
}
