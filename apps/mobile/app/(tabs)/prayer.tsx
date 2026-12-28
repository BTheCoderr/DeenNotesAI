import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { usePrayerToday } from "../../src/api/hooks/usePrayerToday";
import { usePrayerRamadan } from "../../src/api/hooks/usePrayerRamadan";
import { PrayerTodayArch } from "../../src/screens/mihrab/PrayerTodayArch";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { AppScreenHeader } from "../../src/components/navigation/AppScreenHeader";
import { QuickSettingsSheet } from "../../src/components/settings/QuickSettingsSheet";
import { LiveActivityControls } from "../../src/components/prayer/LiveActivityControls";
import { RamadanCompanion } from "../../src/components/ramadan/RamadanCompanion";
import { Segmented } from "../../src/design-system/Fields";
import { Row } from "../../src/design-system/Row";
import { Text as MihrabText } from "../../src/design-system/Text";
import { useTheme } from "../../src/theme/ThemeProvider";
import {
  CalendarSegment,
  PrayerLocalityCard,
  PrayerTodayError,
  PrayerTodayLoading,
} from "../../src/screens/mihrab/PrayerTabLegacySegments";
import { QIBLA_ROUTE, SALAH_PLANNER_ROUTE } from "../../src/contracts/nav";
import { usePremium } from "../../src/hooks/usePremium";
import { usePremiumFeatureFlags } from "../../src/hooks/usePremiumFeatureFlags";
import { setActivityFlag } from "../../src/lib/purchases/activity-flags";
import { readStoredSegment, writeStoredSegment } from "../../src/lib/tab-segment-storage";

const NO_LOCATION_HINT = "Choose a city or enable location to see prayer times.";

type Seg = "today" | "ramadan" | "calendar";

const SEGMENTS: { id: Seg; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "ramadan", label: "Ramadan" },
  { id: "calendar", label: "Calendar" },
];

function PrayerScreen() {
  const { c, gutter } = useTheme();
  const router = useRouter();
  const { openPaywall } = usePremium();
  const { canUseRamadanPlannerSurfaces } = usePremiumFeatureFlags();
  const plannerUnlocked = canUseRamadanPlannerSurfaces;
  const [section, setSection] = useState<Seg>("today");
  const [quickOpen, setQuickOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    void readStoredSegment("prayer", ["today", "ramadan", "calendar"] as const, "today").then(setSection);
  }, []);

  useEffect(() => {
    setActivityFlag("prayerOrQibla", true);
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      clearInterval(id);
      setActivityFlag("prayerOrQibla", false);
    };
  }, []);

  const { data, isLoading, error, refetch, isRefetching } = usePrayerToday();
  const ramadanQ = usePrayerRamadan({ enabled: section === "ramadan" });

  const ok = data && "ok" in data && data.ok;
  const noLocation = data && "ok" in data && !data.ok && data.code === "NO_LOCATION";
  const label = ok ? data.locationLabel : noLocation ? NO_LOCATION_HINT : "Prayer times";
  const today = ok ? data : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right"]}>
      <AppScreenHeader leading={<MihrabText variant="title">Prayer</MihrabText>} onSettings={() => setQuickOpen(true)} />
      <QuickSettingsSheet context="prayer" open={quickOpen} onClose={() => setQuickOpen(false)} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 48, gap: 14 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          section === "today" || section === "ramadan" ? (
            <RefreshControl
              refreshing={isRefetching || ramadanQ.isRefetching}
              onRefresh={() => {
                void refetch();
                if (section === "ramadan") void ramadanQ.refetch();
              }}
              tintColor={c.fill}
            />
          ) : undefined
        }
      >
        <Segmented
          label="Prayer sections"
          value={section}
          onChange={(next) => {
            setSection(next);
            void writeStoredSegment("prayer", next);
          }}
          options={SEGMENTS.map((s) => ({ id: s.id, label: s.label }))}
        />

        {section === "today" ? (
          <>
            {isLoading ? (
              <PrayerTodayLoading />
            ) : error ? (
              <PrayerTodayError onRetry={() => void refetch()} retrying={isRefetching} />
            ) : ok ? (
              <View style={{ gap: 14 }}>
                <PrayerTodayArch data={data} now={now} />
                <PrayerLocalityCard
                  label={label}
                  hijriLabel={data.hijriLabel}
                  currentPrayer={data.schedule.currentPrayer}
                  currentLabel={data.schedule.currentLabel}
                />
                <LiveActivityControls prayer={data} now={now} />
              </View>
            ) : data && "ok" in data && !data.ok ? (
              <PrayerTodayError onRetry={() => void refetch()} retrying={isRefetching} />
            ) : null}
          </>
        ) : null}

        {section === "today" ? (
          <>
            <Row first title="Salah planner" sub="Tasks and reflection around each prayer window" onPress={() => router.push(SALAH_PLANNER_ROUTE)} />
            <Row title="Qibla compass" sub="Direction of the Kaaba from where you are" onPress={() => router.push(QIBLA_ROUTE)} />
          </>
        ) : null}
        {section === "ramadan" ? <RamadanCompanion today={today} query={ramadanQ} now={now} /> : null}

        {section === "calendar" ? (
          <CalendarSegment plannerUnlocked={plannerUnlocked} onPaywall={() => openPaywall("ramadan_planning")} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

export default function PrayerScreenExported() {
  return (
    <ScreenErrorBoundary scope="prayer-tab">
      <PrayerScreen />
    </ScreenErrorBoundary>
  );
}
