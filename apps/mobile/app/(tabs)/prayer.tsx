import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { usePrayerToday } from "../../src/api/hooks/usePrayerToday";
import { usePrayerMonth } from "../../src/api/hooks/usePrayerMonth";
import { usePrayerRamadan } from "../../src/api/hooks/usePrayerRamadan";
import { PrayerTodayArch } from "../../src/screens/mihrab/PrayerTodayArch";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { SettingsGearButton } from "../../src/components/settings/SettingsGearButton";
import { Segmented } from "../../src/design-system/Fields";
import { Row } from "../../src/design-system/Row";
import { Text as MihrabText } from "../../src/design-system/Text";
import { useTheme } from "../../src/theme/ThemeProvider";
import {
  CalendarSegment,
  PrayerLocalityCard,
  PrayerPreferencesSegment,
  PrayerTodayError,
  PrayerTodayLoading,
  RamadanSegment,
} from "../../src/screens/mihrab/PrayerTabLegacySegments";
import {
  PRAYER_PREFERENCES_ROUTE,
  QIBLA_ROUTE,
  SALAH_PLANNER_ROUTE,
  SETTINGS_PROFILE_ROUTE,
} from "../../src/contracts/nav";
import { usePremium } from "../../src/hooks/usePremium";
import { usePremiumFeatureFlags } from "../../src/hooks/usePremiumFeatureFlags";
import {
  refreshStoredDeviceLocation,
} from "../../src/lib/prayer-location";
import {
  readMobilePrayerLocationPrefs,
  writeMobilePrayerLocationPrefs,
} from "../../src/lib/mobile-prayer-prefs";
import {
  readNotificationPermissionRecord,
  requestNotificationPermissions,
  syncNotificationPermissionRecord,
} from "../../src/lib/notifications";
import { bumpPrayerNotificationSchedule } from "../../src/lib/notifications/prayer-schedule-signal";
const NO_LOCATION_HINT = "Choose a city or enable location to see prayer times.";

type Seg = "today" | "ramadan" | "calendar" | "preferences";

const SEGMENTS: { id: Seg; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "ramadan", label: "Ramadan" },
  { id: "calendar", label: "Calendar" },
  { id: "preferences", label: "Preferences" },
];

function PrayerScreen() {
  const { c, gutter } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { openPaywall } = usePremium();
  const { canUseRamadanPlannerSurfaces } = usePremiumFeatureFlags();
  const plannerUnlocked = canUseRamadanPlannerSurfaces;
  const [section, setSection] = useState<Seg>("today");
  const [city, setCity] = useState<string>("");
  const [country, setCountry] = useState<string>("");
  const [region, setRegion] = useState<string>("");
  const [useDevice, setUseDevice] = useState(false);
  const [locBusy, setLocBusy] = useState(false);
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifyHint, setNotifyHint] = useState<string | null>(null);
  const [methodId, setMethodId] = useState<number>(2);
  const [madhab, setMadhab] = useState<0 | 1>(0);
  const [permissionLine, setPermissionLine] = useState<string | null>(null);

  const { data, isLoading, error, refetch, isRefetching } = usePrayerToday();
  const ramadanQ = usePrayerRamadan({ enabled: section === "ramadan" && plannerUnlocked });
  const monthQ = usePrayerMonth({ enabled: section === "calendar" && plannerUnlocked });

  useEffect(() => {
    void readMobilePrayerLocationPrefs().then((p) => {
      if (p) {
        setCity(p.city);
        setCountry(p.country);
        setRegion(p.region ?? "");
        setUseDevice(p.locationMode === "device");
        setMethodId(typeof p.method === "number" ? p.method : 2);
        setMadhab(p.school === 1 ? 1 : 0);
      }
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      void (async () => {
        await syncNotificationPermissionRecord();
        const snap = await readNotificationPermissionRecord();
        setPermissionLine(snap?.status ?? null);
      })();
    }, []),
  );

  const ok = data && "ok" in data && data.ok;
  const noLocation =
    data && "ok" in data && !data.ok && data.code === "NO_LOCATION";
  const label = ok ? data.locationLabel : noLocation ? NO_LOCATION_HINT : "Prayer times";

  const invalidatePrayer = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["prayer"] });
  }, [queryClient]);

  const persistMethod = useCallback(
    async (nextId: number) => {
      setMethodId(nextId);
      await writeMobilePrayerLocationPrefs({ method: nextId });
      bumpPrayerNotificationSchedule();
      await invalidatePrayer();
    },
    [invalidatePrayer],
  );

  const persistMadhab = useCallback(
    async (next: 0 | 1) => {
      setMadhab(next);
      await writeMobilePrayerLocationPrefs({ school: next });
      bumpPrayerNotificationSchedule();
      await invalidatePrayer();
    },
    [invalidatePrayer],
  );

  async function saveManualLocation() {
    const c = city.trim();
    const co = country.trim();
    if (!c || !co) return;
    await writeMobilePrayerLocationPrefs({
      city: c,
      country: co,
      region: region.trim() || undefined,
      locationMode: "manual",
      latitude: undefined,
      longitude: undefined,
    });
    setUseDevice(false);
    await invalidatePrayer();
    bumpPrayerNotificationSchedule();
  }

  async function onToggleDevice(next: boolean) {
    if (next) {
      setLocBusy(true);
      try {
        const { prefs } = await refreshStoredDeviceLocation();
        setUseDevice(prefs.locationMode === "device");
        await invalidatePrayer();
        bumpPrayerNotificationSchedule();
      } finally {
        setLocBusy(false);
      }
    } else {
      await writeMobilePrayerLocationPrefs({
        locationMode: "manual",
        latitude: undefined,
        longitude: undefined,
      });
      setUseDevice(false);
      await invalidatePrayer();
      bumpPrayerNotificationSchedule();
    }
  }

  async function onRequestNotifications() {
    setNotifyBusy(true);
    setNotifyHint(null);
    try {
      const granted = await requestNotificationPermissions();
      await syncNotificationPermissionRecord();
      const snap = await readNotificationPermissionRecord();
      setPermissionLine(snap?.status ?? (granted ? "granted" : "denied"));
      bumpPrayerNotificationSchedule();
      await invalidatePrayer();
      setNotifyHint(
        granted
          ? "Permission granted — we schedule gentle salah reminders locally with your timings."
          : "Notifications are off — salah times still refresh in-app when you open Today or Prayer.",
      );
    } finally {
      setNotifyBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 48, gap: 14 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          section === "today" ? (
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={c.fill}
            />
          ) : undefined
        }
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <MihrabText variant="title">Prayer</MihrabText>
          <SettingsGearButton href={SETTINGS_PROFILE_ROUTE} accessibilityLabel="Settings" />
        </View>
        <Segmented
          label="Prayer sections"
          value={section}
          onChange={setSection}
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
                <PrayerTodayArch data={data} now={Date.now()} />
                <PrayerLocalityCard
                  label={label}
                  hijriLabel={data.hijriLabel}
                  currentPrayer={data.schedule.currentPrayer}
                  currentLabel={data.schedule.currentLabel}
                />
              </View>
            ) : data && "ok" in data && !data.ok ? (
              <PrayerTodayError onRetry={() => void refetch()} retrying={isRefetching} />
            ) : null}
          </>
        ) : null}

        {section === "today" ? (
          <>
            <Row
              first
              title="Salah planner"
              sub="Tasks and reflection around each prayer window"
              onPress={() => router.push(SALAH_PLANNER_ROUTE)}
            />
            <Row title="Qibla compass" sub="Direction of the Kaaba from where you are" onPress={() => router.push(QIBLA_ROUTE)} />
            <Row
              title="Prayer preferences"
              sub="Location, calculation method, reminders"
              onPress={() => router.push(PRAYER_PREFERENCES_ROUTE)}
            />
          </>
        ) : null}
        {section === "ramadan" ? (
          <RamadanSegment
            unlocked={plannerUnlocked}
            query={ramadanQ}
            onPaywall={() => openPaywall("ramadan_planning")}
          />
        ) : null}

        {section === "calendar" ? (
          <CalendarSegment
            unlocked={plannerUnlocked}
            query={monthQ}
            onPaywall={() => openPaywall("ramadan_planning")}
          />
        ) : null}

        {section === "preferences" ? (
          <PrayerPreferencesSegment
            label={label}
            city={city}
            country={country}
            region={region}
            useDevice={useDevice}
            locBusy={locBusy}
            methodId={methodId}
            madhab={madhab}
            permissionLine={permissionLine}
            notifyBusy={notifyBusy}
            notifyHint={notifyHint}
            plannerUnlocked={plannerUnlocked}
            onCity={setCity}
            onCountry={setCountry}
            onRegion={setRegion}
            onToggleDevice={(v) => void onToggleDevice(v)}
            onRefreshLocation={() => void onToggleDevice(true)}
            onSaveManual={() => void saveManualLocation()}
            onMethod={(id) => void persistMethod(id)}
            onMadhab={(id) => void persistMadhab(id)}
            onRequestNotifications={() => void onRequestNotifications()}
            onPaywallReminders={() => openPaywall("advanced_prayer_reminders")}
            onAfterReminderChange={() => void invalidatePrayer()}
          />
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
