import { useQuery } from "@tanstack/react-query";

import {
  readMobilePrayerLocationPrefs,
  writeMobilePrayerLocationPrefs,
} from "../../lib/mobile-prayer-prefs";
import { prayerTodayQueryFromPrefs } from "../../lib/prayer-query";
import { friendlyPrayerLocationLabel } from "../../lib/prayer/friendly-location";
import { fetchPrayerToday } from "../prayer";

export const prayerTodayQueryKey = ["prayer", "today"] as const;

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
      return res;
    },
    staleTime: 15 * 60_000,
    gcTime: 86_400_000,
    refetchOnMount: true,
  });
}
