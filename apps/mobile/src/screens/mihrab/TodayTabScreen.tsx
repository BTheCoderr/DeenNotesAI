import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import type { PrayerTodayPayload } from "../../api/types";
import { RestMode, useRestMode } from "../../components/RestMode";
import { AppScreenHeader } from "../../components/navigation/AppScreenHeader";
import { QuickSettingsSheet } from "../../components/settings/QuickSettingsSheet";
import { DEENNOTES_SAFETY_DISCLAIMER } from "../../contracts/safety-copy";
import { Button } from "../../design-system/Button";
import { Mark } from "../../design-system/Mark";
import { PrayerLine } from "../../design-system/Prayer";
import { Row } from "../../design-system/Row";
import { ArabicText, Text, TranslationText } from "../../design-system/Text";
import { useDailyAyahGlance } from "../../hooks/useDailyAyahGlance";
import { useMobileSession } from "../../hooks/useMobileSession";
import { useTheme } from "../../theme/ThemeProvider";
import type { ContinueReadingState } from "../../lib/quran-continue-reading";
import { formatPrayerClock, formatRelativeMinutes } from "../../lib/prayer/prayer-display";
import { readRamadanCompanion } from "../../lib/ramadan/companion-storage";
import { readSessionMemory } from "../../lib/retention/session-storage";
import { welcomeBackLine } from "../../lib/retention/sessions";
import { readReflectionLibrary } from "../../lib/reflection-library";
import { DEFAULT_TODAY_DASHBOARD, visibleTodaySections, type TodayDashboardPrefs, type TodaySectionId } from "../../lib/today-dashboard/dashboard";
import { readTodayDashboard } from "../../lib/today-dashboard/dashboard-storage";

type Rhythm = { read: boolean; note: boolean; plan: boolean };

type Props = {
  prayer: PrayerTodayPayload | null;
  prayerLoading: boolean;
  now: number;
  reading: ContinueReadingState | null;
  rhythm: Rhythm;
  plannerPaused: boolean;
  onRefresh: () => void;
  refreshing: boolean;
  ayahPreview?: { arabic: string; translation: string; source: string } | null;
};

function hijriLabel(now: number, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB-u-ca-islamic-umalqura", {
      day: "numeric",
      month: "long",
      year: "numeric",
      ...(timeZone ? { timeZone } : {}),
    })
      .format(new Date(now))
      .replace(/ (AH|ERA\d)$/i, "");
  } catch {
    return "";
  }
}

export function TodayTabScreen(props: Props) {
  const { prayer, prayerLoading, now, reading, rhythm, plannerPaused, onRefresh, refreshing, ayahPreview } = props;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const owner = useMobileSession().session?.user.id ?? null;
  const rest = useRestMode();
  const daily = useDailyAyahGlance();
  const [quickOpen, setQuickOpen] = useState(false);
  const [dashboard, setDashboard] = useState<TodayDashboardPrefs>(DEFAULT_TODAY_DASHBOARD);
  const [welcome, setWelcome] = useState("Assalamu alaikum");
  const [recent, setRecent] = useState<{ id: string; title: string }[]>([]);
  const [intentions, setIntentions] = useState<string[]>([]);
  const [weekCount, setWeekCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void readTodayDashboard(owner).then((value) => { if (active) setDashboard(value); });
      void readSessionMemory(owner).then((memory) => {
        if (active) setWelcome(welcomeBackLine({ returning: memory.meaningfulSessions > 1, restMode: rest.paused }));
      });
      void readReflectionLibrary().then((rows) => {
        if (!active) return;
        setRecent(rows.slice(0, 3).map((row) => ({ id: row.id, title: row.title })));
        const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        setWeekCount(rows.filter((row) => new Date(row.created_at).getTime() >= weekAgo).length);
      });
      void readRamadanCompanion(owner).then((state) => { if (active) setIntentions(state.intentions); });
      return () => { active = false; };
    }, [owner, rest.paused]),
  );

  const weekday = new Date(now).toLocaleDateString(undefined, { weekday: "long" });
  const gregorian = new Date(now).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  const hijri = prayer?.hijriLabel?.trim() || hijriLabel(now, prayer?.timezone);

  const nextLine = useMemo(() => {
    if (!prayer?.schedule?.nextPrayer) return null;
    const name = prayer.schedule.nextPrayer;
    const epoch = prayer.schedule.nextAtEpochMs;
    const { time, period } = formatPrayerClock(epoch, prayer.timezone);
    const relative = formatRelativeMinutes(epoch, now);
    return { name, time, period, relative };
  }, [now, prayer]);

  const sections = visibleTodaySections(dashboard);

  function renderSection(id: TodaySectionId): ReactNode {
    if (id === "greeting") {
      return (
        <View key={id}>
          <Text variant="title">{welcome}</Text>
          <Text variant="secondary" style={{ marginTop: 6 }}>
            {[weekday, gregorian, hijri].filter(Boolean).join(" · ")}
          </Text>
        </View>
      );
    }
    if (id === "prayer") {
      return nextLine ? (
        <PrayerLine key={id} name={nextLine.name} relative={nextLine.relative} time={nextLine.time} period={nextLine.period} onPress={() => router.push("/(tabs)/prayer")} />
      ) : (
        <Row key={id} first title={prayerLoading ? "Gathering prayer times…" : "Choose your city"} sub={prayerLoading ? "" : "Prayer times appear once we know where you are."} onPress={() => router.push("/(tabs)/prayer")} />
      );
    }
    if (id === "dailyAyah") {
      const ref = daily.data?.ref;
      if (!ref) {
        return <Row key={id} first title="Open today’s ayah" sub="The daily ayah loads from the Quran library." onPress={() => router.push("/(tabs)/quran")} />;
      }
      return (
        <View key={id} style={{ gap: 10 }}>
          <Text variant="heading">Daily ayah</Text>
          {daily.data?.arabic ? <ArabicText>{daily.data.arabic}</ArabicText> : null}
          {daily.data?.translation ? <TranslationText>{daily.data.translation}</TranslationText> : <Text variant="secondary">Open the reader if this ayah is not saved offline yet.</Text>}
          <Button kind="quiet" label={`Read ${ref.surahId}:${ref.ayah}`} onPress={() => router.push(`/quran/${ref.surahId}?ayahStart=${ref.ayah}&mode=singleAyah`)} />
        </View>
      );
    }
    if (id === "continueReading") {
      return reading ? (
        <View key={id} style={{ gap: 12 }}>
          <Text variant="subheading" tone="goldText">You stopped at {reading.surahId}:{reading.ayah}</Text>
          {ayahPreview ? (
            <>
              <ArabicText>{ayahPreview.arabic}</ArabicText>
              <TranslationText>{ayahPreview.translation}</TranslationText>
            </>
          ) : (
            <Text variant="secondary">Open the reader to load this ayah’s text.</Text>
          )}
          <Button label="Resume reading" onPress={() => router.push(`/quran/${reading.surahId}?ayahStart=${reading.ayah}&mode=continueReading`)} />
        </View>
      ) : (
        <View key={id} style={{ gap: 10 }}>
          <Text variant="heading">Begin reading</Text>
          <Button label="Start with Al-Fatihah" onPress={() => router.push("/quran/1?mode=continueReading&ayahStart=1")} />
        </View>
      );
    }
    if (id === "unfinishedReflection") {
      return <Row key={id} first title="Resume a reflection" sub="Continue a draft or start a note" onPress={() => router.push("/compose/plain_note")} />;
    }
    if (id === "quickNote") {
      return <Row key={id} first title="Write a personal note" sub="Stays on this device" onPress={() => router.push("/compose/plain_note")} />;
    }
    if (id === "recentReflections") {
      if (!recent.length) return <Row key={id} first title="Write your first reflection" onPress={() => router.push("/new-sheet")} />;
      return (
        <View key={id}>
          <Text variant="heading">Recent reflections</Text>
          {recent.map((item, index) => (
            <Row key={item.id} first={index === 0} title={item.title} onPress={() => router.push(`/notes/${item.id}`)} />
          ))}
        </View>
      );
    }
    if (id === "salahPlanner") {
      return <Row key={id} first title={plannerPaused ? "Salah plan, paused" : "Look at your salah plan"} onPress={() => router.push("/salah-planner")} trailing={rhythm.plan ? <Text variant="rowSub">Noted</Text> : undefined} />;
    }
    if (id === "ramadan") {
      return <Row key={id} first title="Ramadan companion" sub="Seasonal countdown and saved intentions" onPress={() => router.push("/(tabs)/prayer")} />;
    }
    if (id === "intentions") {
      if (!intentions.length) return <Row key={id} first title="Add a personal intention" sub="Optional, and kept on this device" onPress={() => router.push("/(tabs)/prayer")} />;
      return (
        <View key={id} style={{ gap: 6 }}>
          <Text variant="heading">Intentions</Text>
          {intentions.slice(0, 3).map((item) => <Text key={item} variant="secondary">{item}</Text>)}
        </View>
      );
    }
    if (id === "weeklyRecap") {
      return (
        <View key={id} style={{ gap: 6 }}>
          <Text variant="heading">This week</Text>
          <Text variant="secondary">{weekCount ? `${weekCount} saved reflection${weekCount === 1 ? "" : "s"} this week.` : "No reflections saved this week. That is fine."}</Text>
        </View>
      );
    }
    return null;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right"]}>
      <AppScreenHeader leading={<Mark height={38} />} onSettings={() => setQuickOpen(true)} />
      <QuickSettingsSheet context="today" open={quickOpen} onClose={() => setQuickOpen(false)} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 24) + 16, gap: 22 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.emerald} />}
      >
        <RestMode />
        {sections.map((id) => renderSection(id))}
        <Text variant="small" center>No streak to keep. Do what helps.</Text>
        <Text variant="small" style={{ lineHeight: 18, color: c.muted }}>{DEENNOTES_SAFETY_DISCLAIMER}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
