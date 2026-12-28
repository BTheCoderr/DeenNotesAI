import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import type { PrayerTodayPayload } from "../../api/types";
import { RestMode } from "../../components/RestMode";
import { SETTINGS_PROFILE_ROUTE } from "../../contracts/nav";
import { DEENNOTES_SAFETY_DISCLAIMER } from "../../contracts/safety-copy";
import { Button, IconButton } from "../../design-system/Button";
import { Mark } from "../../design-system/Mark";
import { PrayerLine } from "../../design-system/Prayer";
import { Row } from "../../design-system/Row";
import { Text, TranslationText } from "../../design-system/Text";
import { useTheme } from "../../theme/ThemeProvider";
import type { ContinueReadingState } from "../../lib/quran-continue-reading";
import { formatPrayerClock, formatRelativeMinutes } from "../../lib/prayer/prayer-display";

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
  /** Optional ayah preview — only when loaded from API/cache */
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
  const {
    prayer,
    prayerLoading,
    now,
    reading,
    rhythm,
    plannerPaused,
    onRefresh,
    refreshing,
    ayahPreview,
  } = props;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();

  const weekday = new Date(now).toLocaleDateString(undefined, { weekday: "long" });
  const hijri = prayer?.hijriLabel?.trim() || hijriLabel(now, prayer?.timezone);

  const nextLine = useMemo(() => {
    if (!prayer?.schedule?.nextPrayer) return null;
    const name = prayer.schedule.nextPrayer;
    const epoch = prayer.schedule.nextAtEpochMs;
    const { time, period } = formatPrayerClock(epoch, prayer.timezone);
    const relative = formatRelativeMinutes(epoch, now);
    return { name, time, period, relative };
  }, [now, prayer]);

  const routineDone = rhythm.read && rhythm.note && rhythm.plan;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 24) + 16,
          gap: 22,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.emerald} />}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Mark height={38} />
          <IconButton icon="gear" label="Settings" onPress={() => router.push(SETTINGS_PROFILE_ROUTE)} />
        </View>

        <View>
          <Text variant="title">Assalamu alaikum</Text>
          <Text variant="secondary" style={{ marginTop: 6 }}>
            {[weekday, hijri].filter(Boolean).join(" · ")}
          </Text>
        </View>

        <RestMode />

        {nextLine ? (
          <PrayerLine
            name={nextLine.name}
            relative={nextLine.relative}
            time={nextLine.time}
            period={nextLine.period}
            onPress={() => router.push("/(tabs)/prayer")}
          />
        ) : (
          <Row
            first
            title={prayerLoading ? "Gathering prayer times…" : "Choose your city"}
            sub={
              prayerLoading
                ? ""
                : "Prayer times appear once we know where you are."
            }
            onPress={() => router.push("/(tabs)/prayer")}
          />
        )}

        {reading ? (
          <View style={{ gap: 14 }}>
            <Text variant="subheading" tone="goldText">
              You stopped at {reading.surahId}:{reading.ayah}
            </Text>
            {ayahPreview ? (
              <>
                <Text accessibilityLanguage="ar">{ayahPreview.arabic}</Text>
                <TranslationText>{ayahPreview.translation}</TranslationText>
                <Text variant="small">{ayahPreview.source}</Text>
              </>
            ) : (
              <Text variant="secondary">Open the reader to load this ayah&apos;s text.</Text>
            )}
            <View style={{ alignItems: "center", paddingVertical: 6 }}>
              <Mark height={24} />
            </View>
            <Button
              label="Resume reading"
              onPress={() =>
                router.push(
                  `/quran/${reading.surahId}?ayahStart=${reading.ayah}&mode=continueReading`,
                )
              }
            />
            <Button
              kind="quiet"
              label="Write a thought"
              onPress={() =>
                router.push(
                  `/quran/${reading.surahId}?ayahStart=${reading.ayah}&mode=singleAyah`,
                )
              }
            />
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <Text variant="heading">Where would you like to begin?</Text>
            <Text variant="secondary">We will keep your place from the first ayah.</Text>
            <Button label="Start with Al-Fatihah" onPress={() => router.push("/quran/1?mode=continueReading&ayahStart=1")} />
            <Button kind="text" label="Choose another surah" onPress={() => router.push("/(tabs)/quran")} />
          </View>
        )}

        <View style={{ gap: 10 }}>
          <Text variant="heading">For today</Text>
          <Row
            first
            title="Read a few ayahs"
            onPress={() =>
              router.push(
                reading
                  ? `/quran/${reading.surahId}?ayahStart=${reading.ayah}&mode=continueReading`
                  : "/quran/1?mode=continueReading&ayahStart=1",
              )
            }
            trailing={rhythm.read ? <Text variant="rowSub">Done</Text> : undefined}
          />
          <Row
            title="Keep one thought"
            onPress={() =>
              reading
                ? router.push(`/quran/${reading.surahId}?ayahStart=${reading.ayah}&mode=singleAyah`)
                : router.push("/compose/plain_note")
            }
            trailing={rhythm.note ? <Text variant="rowSub">Done</Text> : undefined}
          />
          <Row
            title={plannerPaused ? "Salah plan, paused" : "Look at your salah plan"}
            onPress={() => router.push("/salah-planner")}
            trailing={rhythm.plan ? <Text variant="rowSub">Done</Text> : undefined}
          />
          {routineDone ? (
            <View style={{ alignItems: "center", paddingTop: 18, gap: 6 }}>
              <Text variant="heading">That is enough for today</Text>
              <Text variant="secondary" center>
                May it be accepted. Come back whenever you like.
              </Text>
            </View>
          ) : (
            <Text variant="small" center style={{ marginTop: 8 }}>
              No streak to keep. Do what helps.
            </Text>
          )}
        </View>

        <Text variant="small" style={{ lineHeight: 18, color: c.muted }}>
          {DEENNOTES_SAFETY_DISCLAIMER}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}