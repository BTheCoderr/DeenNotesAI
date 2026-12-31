import { useCallback, useEffect, useMemo, useState } from "react";

import { usePrayerRamadan } from "../api/hooks/usePrayerRamadan";
import { usePrayerToday } from "../api/hooks/usePrayerToday";
import type { AyahContent } from "../design-system/Quran";
import { journeyNow, subscribeClock } from "../lib/journeys/clock";
import { savedAyah } from "../lib/journeys/saved-ayahs";
import type { JourneysState } from "../lib/journeys/state";
import { readJourneys, subscribeJourneys } from "../lib/journeys/storage";
import { ramadanMoments, type RamadanMoments } from "../lib/journeys/window";
import { splitVerse, type VerseKey } from "../lib/library/verse-links";
import { epochFromIso, ramadanDaysFromCalendar } from "../lib/ramadan/days";
import { useAyah } from "./useAyah";
import { useMobileSession } from "./useMobileSession";

/** Where this person is in each journey. Never another account's, and null while it is being read. */
export function useJourneys() {
  const auth = useMobileSession();
  const owner = auth.session?.user.id ?? null;
  const [held, setHeld] = useState<{ owner: string | null; state: JourneysState | null; failed: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!auth.ready) return;
    let alive = true;
    const read = () =>
      void readJourneys(owner).then(
        (state) => alive && setHeld({ owner, state, failed: false }),
        () => alive && setHeld({ owner, state: null, failed: true }),
      );
    read();
    const stop = subscribeJourneys(read);
    return () => {
      alive = false;
      stop();
    };
  }, [attempt, auth.ready, owner]);
  const mine = held && auth.ready && held.owner === owner ? held : null;
  return { auth, owner, state: mine?.state ?? null, failed: mine?.failed ?? false, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}

/** Looks again each minute, so a page left open changes when the event does. */
export function useJourneyNow(): number {
  const [now, setNow] = useState(journeyNow);
  useEffect(() => {
    const look = () => setNow(journeyNow());
    const timer = setInterval(look, 60_000);
    const stop = subscribeClock(look);
    return () => {
      clearInterval(timer);
      stop();
    };
  }, []);
  return now;
}

const NO_DAYS: ReturnType<typeof ramadanDaysFromCalendar> = [];

/** From the same Hijri data as the Ramadan page, with the correction someone set there. Empty while it is not known. */
export function useRamadanSeason(enabled = true) {
  const { data: today } = usePrayerToday();
  const place = today?.ok ? today : null;
  const { data } = usePrayerRamadan({ enabled: enabled && Boolean(place) });
  const zone = place?.timezone;
  return useMemo(() => {
    const pack = enabled && data && "ok" in data && data.ok ? data : null;
    const days = pack ? ramadanDaysFromCalendar(pack.days) : NO_DAYS;
    const startMs = epochFromIso(pack?.eve?.timingsIso?.Maghrib);
    return { days, startMs, moments: ramadanMoments(days, startMs, zone) };
  }, [data, enabled, zone]);
}

export const useRamadanMoments = (enabled = true): RamadanMoments | null => useRamadanSeason(enabled).moments;

/** One ayah of a journey, from the source, the saved surah, or the copy kept when the journey began. */
export function useJourneyAyah(key: VerseKey) {
  const at = splitVerse(key);
  const live = useAyah(at.chapter, at.verse);
  const [saved, setSaved] = useState<{ key: string; row: AyahContent | null } | null>(null);
  useEffect(() => {
    let alive = true;
    void savedAyah(key).then((row) => alive && setSaved({ key, row }));
    return () => {
      alive = false;
    };
  }, [key]);
  const copy = saved?.key === key ? saved.row : null;
  return { content: live.content ?? copy, missing: live.missing && saved?.key === key && !copy, retry: live.retry };
}
