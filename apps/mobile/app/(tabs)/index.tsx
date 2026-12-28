import { shareableAyah } from "@shared/ayah-share";
import { normalizeRhythm, type RhythmState } from "@shared/today-rhythm";
import { useQuery } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { rhythmDayKey } from "@shared/today-rhythm";

import { usePrayerToday } from "../../src/api/hooks/usePrayerToday";
import { apiUrl } from "../../src/lib/apiBase";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { useRestMode } from "../../src/components/RestMode";
import { readSalahPlannerCompletionSummary } from "../../src/lib/salah-planner-storage";
import { readContinueReading, type ContinueReadingState } from "../../src/lib/quran-continue-reading";
import { DEFAULT_TRANSLATION_ID, readMobileQuranPrefs } from "../../src/lib/mobile-quran-prefs";
import { readTodayRhythm } from "../../src/lib/today-rhythm-storage";
import { TodayTabScreen } from "../../src/screens/mihrab/TodayTabScreen";

const ONBOARDING_DONE_KEY = "deennotes.mobile.onboarding.v1";

export default function TodayScreen() {
  return (
    <ScreenErrorBoundary scope="today">
      <TodayScreenInner />
    </ScreenErrorBoundary>
  );
}

function TodayScreenInner() {
  const router = useRouter();
  const { data, isLoading, isError, refetch, isRefetching } = usePrayerToday();
  const [now, setNow] = useState(Date.now);
  const [reading, setReading] = useState<ContinueReadingState | null>(null);
  const [translationId, setTranslationId] = useState(DEFAULT_TRANSLATION_ID);
  const [planner, setPlanner] = useState({ done: 0, total: 0 });
  const [rhythmState, setRhythmState] = useState<RhythmState | null>(null);
  const rest = useRestMode();
  const day = rhythmDayKey(new Date(now));

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setNow(Date.now());
      void readContinueReading()
        .then((value) => {
          if (active) setReading(value);
        })
        .catch(() => {});
      void readMobileQuranPrefs()
        .then((prefs) => {
          if (active) setTranslationId(prefs.translationId ?? DEFAULT_TRANSLATION_ID);
        })
        .catch(() => {});
      void readSalahPlannerCompletionSummary()
        .then((value) => {
          if (active) setPlanner(value);
        })
        .catch(() => {});
      void readTodayRhythm(day)
        .then((value) => {
          if (active) setRhythmState(value);
        })
        .catch(() => {});
      const timer = setInterval(() => setNow(Date.now()), 15_000);
      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [day]),
  );

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(ONBOARDING_DONE_KEY).then((v) => {
      if (alive && v !== "1") router.replace("/onboarding");
    });
    return () => {
      alive = false;
    };
  }, [router]);

  const prayer = !isError && data?.ok ? data : null;
  const continueAyahQuery = useQuery({
    queryKey: ["today-continue-ayah", reading?.surahId, reading?.ayah, translationId],
    enabled: Boolean(reading?.surahId && reading?.ayah),
    staleTime: 1_800_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const surahId = reading!.surahId;
      const ayah = reading!.ayah;
      const response = await fetch(
        apiUrl(
          `/api/quran/verse/${encodeURIComponent(`${surahId}:${ayah}`)}?translations=${translationId}`,
        ),
        { signal },
      );
      if (!response.ok) throw new Error("Verse unavailable");
      return shareableAyah(surahId, ayah, await response.json());
    },
  });
  const ayahPreview =
    continueAyahQuery.data && !continueAyahQuery.isError
      ? {
          arabic: continueAyahQuery.data.arabic,
          translation: continueAyahQuery.data.translation,
          source: continueAyahQuery.data.source,
        }
      : null;
  const normalized = normalizeRhythm(rhythmState, day);
  const rhythm = {
    read: normalized.marked.includes("quran"),
    note: normalized.marked.includes("reflection"),
    plan:
      normalized.marked.includes("salah") ||
      (planner.total > 0 && planner.done >= planner.total),
  };

  return (
    <TodayTabScreen
      prayer={prayer}
      prayerLoading={isLoading}
      now={now}
      reading={reading}
      rhythm={rhythm}
      plannerPaused={rest.paused || !rest.ready}
      onRefresh={() => {
        setNow(Date.now());
        void refetch();
      }}
      refreshing={isRefetching}
      ayahPreview={ayahPreview}
    />
  );
}