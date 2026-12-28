import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";

import { FALLBACK_MOBILE_RECITER_ID, fetchRecitations } from "../../api/quran";
import type { RecitationResourceDto } from "../../api/types";
import { PrayerReminderPrefs } from "../PrayerReminderPrefs";
import { setRestPaused, useRestMode } from "../RestMode";
import { SETTINGS_PROFILE_ROUTE } from "../../contracts/nav";
import { Button } from "../../design-system/Button";
import { Row, Section } from "../../design-system/Row";
import { Sheet } from "../../design-system/Sheet";
import { Text } from "../../design-system/Text";
import { useMobileAppearanceControl } from "../../hooks/useMobileAppearance";
import { usePremium } from "../../hooks/usePremium";
import { usePremiumFeatureFlags } from "../../hooks/usePremiumFeatureFlags";
import { useReadingSize } from "../../hooks/useReadingSize";
import { hasAnalyticsConsent, setAnalyticsConsent } from "../../lib/analytics/analytics-consent";
import { maybeLogRetentionDailyOpen } from "../../lib/analytics/retention-daily";
import { readLearningMode, writeLearningMode } from "../../lib/learning-mode-storage";
import {
  readMobilePrayerLocationPrefs,
  writeMobilePrayerLocationPrefs,
} from "../../lib/mobile-prayer-prefs";
import { readMobileQuranPrefs, writeMobileQuranPrefs } from "../../lib/mobile-quran-prefs";
import { bumpPrayerNotificationSchedule } from "../../lib/notifications/prayer-schedule-signal";
import { isPrayerLocationConfigured } from "../../contracts/prayer-location";
import { refreshStoredDeviceLocation } from "../../lib/prayer-location";
import { CALCULATION_METHOD_OPTIONS } from "../../lib/prayer/prayer-methods";
import { READING_SIZE_OPTIONS } from "../../lib/reading-size-storage";
import { QURAN_PLAYBACK_RATES, formatPlaybackRate, type QuranPlaybackRate } from "../../lib/quran/quran-playback-policy";
import { liveActivitySupport } from "../../lib/live-activity/runtime";
import { readRecitersSnapshot, writeRecitersSnapshot } from "../../lib/reciters-snapshot-storage";
import { isProductAnalyticsConfigured } from "../../lib/sentry/mobile";
import { fetchMobileTranslations } from "../../lib/quran/translations";
import type { Appearance } from "../../theme/ThemeProvider";

export type QuickSettingsContext = "today" | "reflect" | "quran" | "prayer";

const TITLES: Record<QuickSettingsContext, string> = {
  today: "Today",
  reflect: "Reflect",
  quran: "Quran",
  prayer: "Prayer",
};

export function QuickSettingsSheet({
  context,
  open,
  onClose,
}: {
  context: QuickSettingsContext;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  return (
    <Sheet open={open} title={TITLES[context]} onClose={onClose}>
      {context === "today" ? <TodayQuickSettings /> : null}
      {context === "reflect" ? <ReflectQuickSettings onClose={onClose} /> : null}
      {context === "quran" ? <QuranQuickSettings /> : null}
      {context === "prayer" ? <PrayerQuickSettings onClose={onClose} /> : null}
      <Button
        kind="quiet"
        label="All Settings"
        onPress={() => {
          onClose();
          router.push(SETTINGS_PROFILE_ROUTE);
        }}
        style={{ marginTop: 18 }}
      />
    </Sheet>
  );
}

function TodayQuickSettings() {
  const router = useRouter();
  const { appearance, setAppearance } = useMobileAppearanceControl();
  const rest = useRestMode();
  return (
    <View>
      <Section title="Customize Today" top={4}>
        <Row first title="Customize Today" sub="Order, hide, and focus" onPress={() => router.push("/settings/customize-today")} />
        <Row title="Daily ayah preferences" sub="Reading size and translation" onPress={() => router.push("/settings/quran")} />
      </Section>
      <Section title="Appearance">
        {(["light", "dark", "auto"] as Appearance[]).map((mode, index) => (
          <Row
            key={mode}
            first={index === 0}
            kind="choice"
            title={mode === "auto" ? "Match system" : mode === "dark" ? "Dark" : "Light"}
            selected={appearance === mode}
            onPress={() => setAppearance(mode)}
          />
        ))}
      </Section>
      <Section title="Reminders">
        <PrayerReminderToggles />
      </Section>
      <Section title="Daily routine">
        <Row
          first
          kind="switch"
          title="Rest mode"
          sub="Pauses salah checkmarks. Prayer times and reminders stay the same."
          value={rest.paused}
          disabled={!rest.ready || rest.busy}
          onPress={() => setRestPaused(!rest.paused)}
        />
      </Section>
    </View>
  );
}

function ReflectQuickSettings({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const openSettings = (href: "/settings/folders" | "/settings/privacy" | "/settings/recordings" | "/settings/learning-mode") => {
    onClose();
    router.push(href);
  };
  const [learning, setLearning] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [analyticsBusy, setAnalyticsBusy] = useState(false);

  useEffect(() => {
    void readLearningMode().then((p) => setLearning(p.enabled));
    if (isProductAnalyticsConfigured()) void hasAnalyticsConsent().then(setAnalytics);
  }, []);

  return (
    <View>
      <Section title="Folders" top={4}>
        <Row
          first
          title="Folders"
          sub="Reflections stay sorted by date."
          onPress={() => openSettings("/settings/folders")}
        />
      </Section>
      <Section title="Privacy">
        {isProductAnalyticsConfigured() ? (
          <Row
            first
            kind="switch"
            title="Share optional usage counts"
            value={analytics}
            disabled={analyticsBusy}
            onPress={() => {
              setAnalyticsBusy(true);
              const next = !analytics;
              void setAnalyticsConsent(next)
                .then(() => {
                  setAnalytics(next);
                  if (next) void maybeLogRetentionDailyOpen();
                })
                .catch(() => setAnalytics(false))
                .finally(() => setAnalyticsBusy(false));
            }}
          />
        ) : (
          <Text variant="secondary">Optional usage counts stay off.</Text>
        )}
        <Row title="Privacy" sub="What stays on this device" onPress={() => openSettings("/settings/privacy")} />
      </Section>
      <Section title="Journal">
        <Row first title="Journal preferences" sub="Learning mode and continuity" onPress={() => openSettings("/settings/learning-mode")} />
        <Row
          kind="switch"
          title="Learning mode"
          sub="Gentler language if you are new to Islam"
          value={learning}
          onPress={() => {
            const next = !learning;
            setLearning(next);
            void writeLearningMode({ enabled: next });
          }}
        />
        <Row title="Recordings" sub="Khutbah audio on this device" onPress={() => openSettings("/settings/recordings")} />
      </Section>
    </View>
  );
}

function QuranQuickSettings() {
  const { readingSize, setReadingSize } = useReadingSize();
  const [immersive, setImmersive] = useState(false);
  const [translationId, setTranslationId] = useState(20);
  const [reciterId, setReciterId] = useState(FALLBACK_MOBILE_RECITER_ID);
  const [playbackRate, setPlaybackRate] = useState<QuranPlaybackRate>(1);
  const router = useRouter();
  const [offlineReciters, setOfflineReciters] = useState<RecitationResourceDto[]>([]);
  const translationsQ = useQuery({
    queryKey: ["mobile", "quran", "translations"],
    queryFn: fetchMobileTranslations,
    staleTime: 86_400_000,
  });
  const recitationsQ = useQuery({
    queryKey: ["mobile", "quran", "recitations"],
    queryFn: fetchRecitations,
    staleTime: 86_400_000,
  });
  const reciters = recitationsQ.data?.length ? recitationsQ.data : offlineReciters;

  useEffect(() => {
    void readMobileQuranPrefs().then((p) => {
      setImmersive(Boolean(p.immersiveReading));
      setTranslationId(p.translationId ?? 20);
      setReciterId(p.reciterId?.trim() || FALLBACK_MOBILE_RECITER_ID);
      setPlaybackRate(p.playbackRate ?? 1);
    });
    void readRecitersSnapshot().then((s) => {
      if (s?.items?.length) setOfflineReciters(s.items);
    });
  }, []);

  useEffect(() => {
    if (recitationsQ.data?.length) void writeRecitersSnapshot(recitationsQ.data);
  }, [recitationsQ.data]);

  const translations = (translationsQ.data ?? []).filter((t) => t.languageName === "english" || t.id === translationId).slice(0, 8);

  return (
    <View>
      <Section title="Arabic font size" top={4}>
        {READING_SIZE_OPTIONS.map((opt, index) => (
          <Row
            key={opt.id}
            first={index === 0}
            kind="choice"
            title={opt.label}
            selected={readingSize === opt.id}
            onPress={() => setReadingSize(opt.id)}
          />
        ))}
      </Section>
      <Section title="Translation">
        {translations.length ? (
          translations.map((t, index) => (
            <Row
              key={t.id ?? index}
              first={index === 0}
              kind="choice"
              title={t.name ?? `Translation ${t.id}`}
              sub={t.authorName}
              selected={t.id === translationId}
              onPress={() => {
                if (!t.id) return;
                setTranslationId(t.id);
                void writeMobileQuranPrefs({ translationId: t.id });
              }}
            />
          ))
        ) : (
          <Text variant="secondary">
            {translationsQ.isError ? "Translations need a connection. The reader keeps the last saved choice." : "Loading translations…"}
          </Text>
        )}
      </Section>
      <Section title="Reciter">
        <Row
          first
          kind="choice"
          title="Default"
          selected={reciterId === FALLBACK_MOBILE_RECITER_ID}
          onPress={() => {
            setReciterId(FALLBACK_MOBILE_RECITER_ID);
            void writeMobileQuranPrefs({ reciterId: FALLBACK_MOBILE_RECITER_ID });
          }}
        />
        {reciters.slice(0, 8).map((r) => {
          const id = String(r.id);
          return (
            <Row
              key={id}
              kind="choice"
              title={r.reciterName ?? r.translatedName ?? `Reciter ${id}`}
              selected={id === reciterId}
              onPress={() => {
                setReciterId(id);
                void writeMobileQuranPrefs({ reciterId: id });
              }}
            />
          );
        })}
      </Section>
      <Section title="Playback speed">
        {QURAN_PLAYBACK_RATES.map((rate, index) => (
          <Row
            key={rate}
            first={index === 0}
            kind="choice"
            title={formatPlaybackRate(rate)}
            selected={playbackRate === rate}
            onPress={() => {
              setPlaybackRate(rate);
              void writeMobileQuranPrefs({ playbackRate: rate });
            }}
          />
        ))}
      </Section>
      <Section title="Reading mode">
        <Row
          first
          kind="switch"
          title="Focus mode"
          sub="Larger Arabic and quieter controls in the reader"
          value={immersive}
          onPress={() => {
            const next = !immersive;
            setImmersive(next);
            void writeMobileQuranPrefs({ immersiveReading: next });
          }}
        />
      </Section>
      <Section title="Offline audio">
        <Row first title="Downloads and offline storage" sub="Saved surahs and audio" onPress={() => router.push("/settings/offline")} />
      </Section>
    </View>
  );
}

function PrayerQuickSettings({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [method, setMethod] = useState(2);
  const [useDevice, setUseDevice] = useState(false);
  const [label, setLabel] = useState("No city saved yet");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    void readMobilePrayerLocationPrefs().then((p) => {
      if (!p) return;
      setMethod(p.method);
      setUseDevice(p.locationMode === "device");
      setLabel(
        [p.city, p.country].filter(Boolean).join(", ") ||
          (isPrayerLocationConfigured(p) ? "Using your precise location" : "No city saved yet"),
      );
    });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["prayer"] });
    bumpPrayerNotificationSchedule();
    reload();
  }

  return (
    <View>
      <Section title="Location" top={4}>
        <Text variant="secondary">{label}</Text>
        <Row
          first
          title="Choose a city"
          sub="Prayer times use this saved place"
          onPress={() => {
            onClose();
            router.push("/settings/location");
          }}
        />
        <Row
          kind="switch"
          title="Use precise location"
          value={useDevice}
          disabled={busy}
          onPress={() => {
            setBusy(true);
            void (async () => {
              try {
                if (!useDevice) await refreshStoredDeviceLocation();
                else {
                  await writeMobilePrayerLocationPrefs({
                    locationMode: "manual",
                    latitude: undefined,
                    longitude: undefined,
                  });
                }
                await refresh();
              } finally {
                setBusy(false);
              }
            })();
          }}
        />
      </Section>
      <Section title="Calculation method">
        {CALCULATION_METHOD_OPTIONS.map((opt, index) => (
          <Row
            key={opt.id}
            first={index === 0}
            kind="choice"
            title={opt.label}
            selected={method === opt.id}
            onPress={() => {
              setMethod(opt.id);
              void writeMobilePrayerLocationPrefs({ method: opt.id }).then(refresh);
            }}
          />
        ))}
      </Section>
      <Section title="Prayer reminders">
        <PrayerReminderToggles />
      </Section>
      <Section title="Hijri and Live Activities">
        <Row first title="Hijri adjustments" sub="Calendar offset and Ramadan" onPress={() => { onClose(); router.push("/settings/hijri"); }} />
        <Row title="Live Activities" sub={liveActivitySupport().explanation} onPress={() => { onClose(); router.push("/settings/notifications"); }} />
      </Section>
    </View>
  );
}

function PrayerReminderToggles() {
  const { openPaywall } = usePremium();
  const { canUseAdvancedPrayerReminders } = usePremiumFeatureFlags();
  const queryClient = useQueryClient();
  return (
    <PrayerReminderPrefs
      advancedUnlocked={canUseAdvancedPrayerReminders}
      onRequestAdvanced={() => openPaywall("advanced_prayer_reminders")}
      onAfterChange={() => {
        void queryClient.invalidateQueries({ queryKey: ["prayer"] });
      }}
    />
  );
}
