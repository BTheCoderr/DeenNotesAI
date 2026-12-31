import AsyncStorage from "@react-native-async-storage/async-storage";
import { normalizeRhythm, rhythmDayKey, type RhythmState } from "@shared/today-rhythm";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { usePrayerToday } from "../../src/api/hooks/usePrayerToday";
import { useRestMode } from "../../src/components/RestMode";
import { usePlusDiscovery } from "../../src/hooks/usePlusDiscovery";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { readContinueReading, type ContinueReadingState } from "../../src/lib/quran-continue-reading";
import { readSalahPlannerCompletionSummary } from "../../src/lib/salah-planner-storage";
import { readTodayRhythm } from "../../src/lib/today-rhythm-storage";
import { TodayTabScreen } from "../../src/screens/mihrab/TodayTabScreen";

const ONBOARDING_DONE_KEY = "deennotes.mobile.onboarding.v1";

export default function TodayScreen() {
  const auth = useMobileSession();
  return (
    <ScreenErrorBoundary scope="today">
      <TodayScreenInner key={auth.ready ? auth.session?.user.id ?? "guest" : "waiting"} />
    </ScreenErrorBoundary>
  );
}

function TodayScreenInner() {
  const router = useRouter();
  const { data, isLoading, isError, refetch, isRefetching } = usePrayerToday();
  const [now, setNow] = useState(Date.now);
  /** undefined while the saved place is still being read, so the first visit text never flashes. */
  const [reading, setReading] = useState<ContinueReadingState | null | undefined>(undefined);
  const [planner, setPlanner] = useState({ done: 0, total: 0 });
  const [rhythmState, setRhythmState] = useState<RhythmState | null>(null);
  const rest = useRestMode();
  const [setUp, setSetUp] = useState(false);
  usePlusDiscovery(setUp);
  const day = rhythmDayKey(new Date(now));

  const load = useCallback(async () => {
    const [place, plan, rhythm] = await Promise.all([
      readContinueReading().catch(() => null),
      readSalahPlannerCompletionSummary().catch(() => ({ done: 0, total: 0 })),
      readTodayRhythm(day).catch(() => null),
    ]);
    return { place, plan, rhythm };
  }, [day]);

  const refreshLocal = useCallback(() => {
    void load().then((next) => {
      setReading(next.place);
      setPlanner(next.plan);
      setRhythmState(next.rhythm);
    });
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      refreshLocal();
      const timer = setInterval(() => setNow(Date.now()), 15_000);
      return () => clearInterval(timer);
    }, [refreshLocal]),
  );

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(ONBOARDING_DONE_KEY).then((v) => {
      if (!alive) return;
      if (v !== "1") router.replace("/onboarding");
      else setSetUp(true);
    });
    return () => {
      alive = false;
    };
  }, [router]);

  const marked = normalizeRhythm(rhythmState, day).marked;
  return (
    <TodayTabScreen
      prayer={!isError && data?.ok ? data : null}
      prayerLoading={isLoading}
      noLocation={Boolean(data && !data.ok && data.code === "NO_LOCATION")}
      now={now}
      reading={reading}
      done={{
        read: marked.includes("quran"),
        note: marked.includes("reflection"),
        plan: marked.includes("salah") || (planner.total > 0 && planner.done >= planner.total),
      }}
      resting={rest.paused}
      onChanged={refreshLocal}
      onRefresh={() => {
        setNow(Date.now());
        refreshLocal();
        void refetch();
      }}
      refreshing={isRefetching}
    />
  );
}
