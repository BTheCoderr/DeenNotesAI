import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { PrayerTodayPayload } from "../../api/types";
import { AppScreenHeader } from "../../components/navigation/AppScreenHeader";
import { QIBLA_ROUTE, RAMADAN_ROUTE, SETTINGS_PROFILE_ROUTE } from "../../contracts/nav";
import { AyahReflectionSheet } from "../../components/quran/AyahReflectionSheet";
import { Button } from "../../design-system/Button";
import { Mark } from "../../design-system/Mark";
import { PrayerLine } from "../../design-system/Prayer";
import { Icon } from "../../design-system/Icon";
import { Row, Section } from "../../design-system/Row";
import { Ornament, RibbonTick, Skeleton } from "../../design-system/Status";
import { ArabicText, Text, TranslationText } from "../../design-system/Text";
import { useAyah } from "../../hooks/useAyah";
import { useDailyAyahGlance } from "../../hooks/useDailyAyahGlance";
import { useJourneyNow, useJourneys, useRamadanMoments } from "../../hooks/useJourneys";
import { journeyHref, partName } from "../../lib/journeys/registry";
import { nextDay, standing } from "../../lib/journeys/state";
import { eventDate, featuredJourney, journeyWindow, seasonIsNear } from "../../lib/journeys/window";
import { useMobileSession } from "../../hooks/useMobileSession";
import { formatPrayerClock, formatRelativeMinutes } from "../../lib/prayer/prayer-display";
import { ayahReference } from "../../lib/quran/surah-names";
import type { ContinueReadingState } from "../../lib/quran-continue-reading";
import { readRamadanCompanion } from "../../lib/ramadan/companion-storage";
import { phoneEntries } from "../../lib/library/sources";
import { showToast } from "../../lib/toast";
import { readReflectionLibrary } from "../../lib/reflection-library";
import { readComposeDraft } from "../../lib/compose-draft-storage";
import { DEFAULT_TODAY_DASHBOARD, visibleTodaySections, type TodayDashboardPrefs, type TodaySectionId } from "../../lib/today-dashboard/dashboard";
import { readTodayDashboard } from "../../lib/today-dashboard/dashboard-storage";
import { useTheme } from "../../theme/ThemeProvider";


type Props = {
  prayer: PrayerTodayPayload | null;
  prayerLoading: boolean;
  noLocation: boolean;
  now: number;
  /** undefined while it is being read, null on a first visit. */
  reading: ContinueReadingState | null | undefined;
  done: { read: boolean; note: boolean; plan: boolean };
  resting: boolean;
  /** Called after a note is kept or the plan changes, so the three ribbons stay true. */
  onChanged: () => void;
  onRefresh: () => void;
  refreshing: boolean;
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

export function TodayTabScreen({ prayer, prayerLoading, noLocation, now, reading, done, resting, onChanged, onRefresh, refreshing }: Props) {
  const router = useRouter();
  const { c, gutter } = useTheme();
  const session = useMobileSession();
  const owner = session.session?.user.id ?? null;
  const { state: journeys } = useJourneys();
  const journeyClock = useJourneyNow();
  const moments = useRamadanMoments(seasonIsNear(journeyClock));
  const featured = journeys ? featuredJourney(journeyClock, moments, (slug) => standing(journeys, slug)) : null;
  const daily = useDailyAyahGlance();
  const place = useAyah(reading?.surahId ?? null, reading?.ayah ?? null);
  const [writing, setWriting] = useState(false);
  const [dashboard, setDashboard] = useState<TodayDashboardPrefs>(DEFAULT_TODAY_DASHBOARD);
  const [recent, setRecent] = useState<{ id: string; title: string }[]>([]);
  const [intentions, setIntentions] = useState<string[]>([]);
  const [weekCount, setWeekCount] = useState(0);
  const [hasDraft, setHasDraft] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!session.ready) return;
      let active = true;
      void readTodayDashboard(owner).then((value) => {
        if (active) setDashboard(value);
      });
      void readReflectionLibrary(owner).then((rows) => {
        if (!active) return;
        setRecent(rows.slice(0, 3).map((row) => ({ id: row.id, title: row.title })));
        const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        setWeekCount(rows.filter((row) => new Date(row.created_at).getTime() >= weekAgo).length);
      });
      void readComposeDraft(owner, "plain_note").then((draft) => {
        if (active) setHasDraft(Boolean(draft.trim()));
      });
      void readRamadanCompanion(owner).then((state) => {
        if (active) setIntentions(state.intentions);
      });
      return () => {
        active = false;
      };
    }, [owner, session.ready]),
  );

  const zone = prayer?.timezone;
  const weekday = useMemo(() => {
    try {
      return new Date(now).toLocaleDateString("en-US", { weekday: "long", ...(zone ? { timeZone: zone } : {}) });
    } catch {
      return new Date(now).toLocaleDateString("en-US", { weekday: "long" });
    }
  }, [now, zone]);
  const hijri = prayer?.hijriLabel?.trim() || hijriLabel(now, zone);

  const next = useMemo(() => {
    const at = prayer?.schedule?.nextAtEpochMs;
    if (!prayer?.schedule?.nextPrayer || at == null) return null;
    const key = (value: number) => new Date(value).toLocaleDateString("en-CA", zone ? { timeZone: zone } : undefined);
    const tomorrow = key(at) !== key(now);
    return {
      name: prayer.schedule.nextPrayer,
      ...formatPrayerClock(at, zone),
      relative: `${formatRelativeMinutes(at, now)}${tomorrow ? ", tomorrow" : ""}`,
    };
  }, [now, prayer, zone]);

  const readerRoute = reading ? (`/quran/${reading.surahId}?ayahStart=${reading.ayah}&mode=continueReading` as const) : ("/quran/1?ayahStart=1&mode=continueReading" as const);
  const writeThought = () => {
    if (reading && place.verse) setWriting(true);
    else router.push("/compose/plain_note");
  };

  function renderPlace(): ReactNode {
    if (reading === undefined) return <View style={{ height: 260 }} />;
    if (!reading) {
      return (
        <View style={{ alignItems: "center" }}>
          <Text variant="heading" center accessibilityRole="header">
            Where would you like to begin?
          </Text>
          <Text variant="secondary" center style={{ marginTop: 6, marginBottom: 16 }}>
            We will keep your place from the first ayah.
          </Text>
          <Button label="Start with Al-Fatihah" onPress={() => router.push(readerRoute)} />
          <Button kind="text" label="Choose another surah" onPress={() => router.push("/(tabs)/quran")} />
        </View>
      );
    }
    return (
      <View style={{ alignItems: "center" }}>
        <Text variant="secondary" tone="goldText" center style={{ fontWeight: "600" }}>
          You stopped at {ayahReference(reading.surahId, reading.ayah)}
        </Text>
        {place.content ? (
          <>
            <ArabicText center style={{ marginTop: 8 }}>
              {place.content.arabic}
            </ArabicText>
            <TranslationText center style={{ marginTop: 6 }}>
              {place.content.translation}
            </TranslationText>
            <Text variant="small" center style={{ marginTop: 8 }}>
              {place.content.source}
            </Text>
          </>
        ) : place.missing ? (
          <Text variant="secondary" center style={{ paddingVertical: 22 }}>
            This surah is not saved on your phone. It opens when you are back online.
          </Text>
        ) : (
          <View style={{ alignSelf: "stretch", alignItems: "center", gap: 14, paddingTop: 20, paddingBottom: 6 }}>
            <Skeleton height={56} width="80%" />
            <Skeleton height={18} width="60%" />
          </View>
        )}
        <View style={{ alignSelf: "stretch" }}>
          <Ornament />
        </View>
        <Button label="Resume reading" onPress={() => router.push(readerRoute)} />
        <Button kind="text" label="Write a thought" onPress={writeThought} />
      </View>
    );
  }

  function renderForToday(): ReactNode {
    const rows = [
      { title: "Read a few ayahs", done: done.read, onPress: () => router.push(readerRoute) },
      { title: "Keep one thought", done: done.note, onPress: writeThought },
      { title: resting ? "Salah plan, paused" : "Look at your salah plan", done: done.plan, onPress: () => router.push("/salah-planner") },
    ];
    return (
      <Section title="For today" top={8}>
        {rows.map((row, index) => (
          <Row
            key={row.title}
            first={index === 0}
            title={row.title}
            spoken={row.done ? `${row.title}, done` : undefined}
            leading={<RibbonTick done={row.done} />}
            trailing={row.done ? <Text variant="small">Done</Text> : undefined}
            onPress={row.onPress}
          />
        ))}
        {rows.every((row) => row.done) ? (
          <View style={{ alignItems: "center", paddingTop: 22 }}>
            <Text variant="heading" center>
              That is enough for today
            </Text>
            <Text variant="secondary" center style={{ marginTop: 4 }}>
              May it be accepted. Come back whenever you like.
            </Text>
          </View>
        ) : (
          <Text variant="small" center style={{ marginTop: 16 }}>
            No streak to keep. Do what helps.
          </Text>
        )}
      </Section>
    );
  }

  /** Only ever one. What comes next is always an invitation, never a count of days gone by. */
  function renderJourney(): ReactNode {
    if (!featured) return null;
    const run = journeys?.mine[featured.slug]?.current;
    const next = run ? nextDay(featured, run) : null;
    const { phase, opensAt } = journeyWindow(featured, journeyClock, moments);
    const sub = run
      ? next === null ? "Look back at what you kept" : `Continue with ${partName(featured, next).toLowerCase()}, ${featured.days[next - 1].theme}`
      : phase === "upcoming" ? `Begins ${eventDate(opensAt)}` : featured.short;
    return (
      <View>
        <Row first title={featured.title} sub={sub} leading={<Icon name="mark" color={c.goldText} />} onPress={() => router.push(journeyHref(featured.slug))} />
        <Row title={run && next === null ? "Discover another journey" : "All journeys"} onPress={() => router.push("/events")} />
      </View>
    );
  }

  function renderSection(id: TodaySectionId): ReactNode {
    switch (id) {
      case "greeting":
        return (
          <View>
            <Text variant="title">Assalamu alaikum</Text>
            <Text variant="secondary" style={{ marginTop: 5 }}>
              {[weekday, hijri].filter(Boolean).join(", ")}
            </Text>
          </View>
        );
      case "prayer":
        if (next) {
          return (
            <View>
              <PrayerLine name={next.name} relative={next.relative} time={next.time} period={next.period} onPress={() => router.push("/(tabs)/prayer")} />
              <Row title="Qibla" leading={<Icon name="compass" color={c.goldText} />} onPress={() => router.push(QIBLA_ROUTE)} />
            </View>
          );
        }
        if (prayerLoading) {
          return (
            <View style={{ paddingVertical: 20 }}>
              <Skeleton height={46} />
            </View>
          );
        }
        return noLocation ? (
          <Row first title="Choose your city" sub="Prayer times appear once we know where you are" onPress={() => router.push("/(tabs)/prayer")} />
        ) : (
          <Row first title="Prayer times did not load" sub="Pull down to try again" onPress={onRefresh} />
        );
      case "continueReading":
        return renderPlace();
      case "forToday":
        return renderForToday();
      case "dailyAyah": {
        const ref = daily.data?.ref;
        if (!ref) return <Row first title="Open today’s ayah" sub="The daily ayah loads from the Quran library" onPress={() => router.push("/(tabs)/quran")} />;
        return (
          <Section title="Daily ayah" top={0}>
            {daily.data?.arabic ? <ArabicText>{daily.data.arabic}</ArabicText> : null}
            {daily.data?.translation ? <TranslationText style={{ marginTop: 6 }}>{daily.data.translation}</TranslationText> : null}
            <Row first title={`Read ${ayahReference(ref.surahId, ref.ayah)}`} onPress={() => router.push(`/quran/${ref.surahId}?ayahStart=${ref.ayah}&mode=singleAyah`)} />
          </Section>
        );
      }
      case "unfinishedReflection":
        return <Row first title="Return to your draft" sub="A note you have not finished" onPress={() => router.push("/compose/plain_note")} />;
      case "quickNote":
        return <Row first title="Write a note" sub="Stays on this phone" onPress={() => router.push("/compose/plain_note")} />;
      case "recentReflections":
        if (!recent.length) return <Row first title="Write your first reflection" onPress={() => router.push("/new-sheet")} />;
        return (
          <Section title="Recent reflections" top={0}>
            {recent.map((item, index) => (
              <Row key={item.id} first={index === 0} title={item.title} onPress={() => router.push(`/notes/${item.id}`)} />
            ))}
          </Section>
        );
      case "salahPlanner":
        return <Row first title={resting ? "Salah plan, paused" : "Salah planner"} onPress={() => router.push("/salah-planner")} />;
      case "ramadan":
        return <Row first title="Ramadan" sub="Countdown and saved intentions" onPress={() => router.push(RAMADAN_ROUTE)} />;
      case "intentions":
        if (!intentions.length) return <Row first title="Add a personal intention" sub="Optional, and kept on this phone" onPress={() => router.push(RAMADAN_ROUTE)} />;
        return (
          <Section title="Intentions" top={0}>
            {intentions.slice(0, 3).map((item) => (
              <Text key={item} variant="note">
                {item}
              </Text>
            ))}
          </Section>
        );
      case "journey":
        return renderJourney();
      case "friday":
        return (
          <Section title="Friday" top={0}>
            <Row first title="Open Al-Kahf" onPress={() => router.push("/quran/18?mode=continueReading")} />
            <Row title="Write a Friday takeaway" sub="Stays on this phone" onPress={() => router.push("/compose/plain_note?kind=friday")} />
            <Row title="Khutbah Studio" onPress={() => router.push("/recordings")} />
          </Section>
        );
      case "revisit":
        return <Row first title="Look back at something you kept" sub="Opens one of your earlier notes" onPress={() => void lookBack()} />;
      case "weeklyRecap":
        return (
          <Row
            first
            title="Your week"
            sub={weekCount ? `${weekCount} ${weekCount === 1 ? "note" : "notes"} kept` : "A quiet look back, whenever you like"}
            onPress={() => router.push("/weekly-recap")}
          />
        );
      case "gratitude":
        return <Row first title="Gratitude journal" sub="One small question, any day of the year" onPress={() => router.push("/gratitude")} />;
    }
  }

  /** The words themselves never show on Today, where someone else may see the screen. */
  async function lookBack() {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const old = (await phoneEntries(owner)).entries.filter((row) => (row.kind === "ayah" || row.kind === "notes" || row.kind === "khutbah") && row.at > 0 && row.at < weekAgo);
    if (!old.length) return showToast("Nothing here is more than a week old yet");
    router.push(old[Math.floor(Math.random() * old.length)].href);
  }

  const sections = visibleTodaySections(dashboard).filter((id) => (id !== "unfinishedReflection" || hasDraft) && (id !== "journey" || featured !== null) && (id !== "friday" || (weekday === "Friday" && !resting)));
  /** Always on the page, so nobody has to find AI by typing a note first. */
  const shapeRow = (
    <View style={{ marginTop: 18 }}>
      <Row first title="Shape a reflection with AI" sub="Start with a few words of yours" leading={<Icon name="scroll" color={c.goldText} />} onPress={() => router.push("/compose/paste_notes")} />
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right"]}>
      <AppScreenHeader leading={<Mark height={38} />} onSettings={() => router.push(SETTINGS_PROFILE_ROUTE)} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.emerald} />}
      >
        {sections.map((id, index) => (
          <View key={id} style={{ marginTop: index === 0 || id === "prayer" ? 0 : 26 }}>
            {renderSection(id)}
            {id === "continueReading" ? shapeRow : null}
          </View>
        ))}
        {sections.includes("continueReading") ? null : shapeRow}
        <Button kind="text" label="Arrange this page" onPress={() => router.push("/settings/customize-today")} style={{ marginTop: 24 }} />
      </ScrollView>
      {writing && reading && place.verse ? (
        <AyahReflectionSheet
          chapter={reading.surahId}
          verse={place.verse}
          close={() => {
            setWriting(false);
            onChanged();
          }}
          compose={() => {
            setWriting(false);
            router.push({ pathname: "/compose/quran_reflection", params: { surah: String(reading.surahId), ayah: String(reading.ayah) } });
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}
