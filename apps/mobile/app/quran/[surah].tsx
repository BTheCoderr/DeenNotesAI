import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useChapterVerses } from "../../src/api/hooks/useChapterVerses";
import { useChapters } from "../../src/api/hooks/useChapters";
import type { ChapterVersesResponse } from "../../src/api/types";
import { QuranSurahReader } from "../../src/components/quran/QuranSurahReader";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { usePremium } from "../../src/hooks/usePremium";
import { usePremiumFeatureFlags } from "../../src/hooks/usePremiumFeatureFlags";
import { setActivityFlag } from "../../src/lib/purchases/activity-flags";
import { readContinueReading } from "../../src/lib/quran-continue-reading";
import { safeBack } from "../../src/lib/navigation/safe-back";
import { cachedVersesMatchTranslation, readCachedChapterVerses } from "../../src/lib/quran-offline-cache";
import { DEFAULT_TRANSLATION_ID, readMobileQuranPrefs } from "../../src/lib/mobile-quran-prefs";
import { Button } from "../../src/design-system/Button";
import { Text } from "../../src/design-system/Text";
import { useTheme } from "../../src/theme/ThemeProvider";
import { resolveAyahRangeForReader } from "../../src/lib/quran-reader-range";
import type { QuranReadingModeId } from "../../src/types/quran-reading";

const READER_MODE_LABELS: Record<QuranReadingModeId, string> = {
  singleAyah: "One ayah",
  ayahRange: "A range of ayahs",
  fullSurah: "",
  juz: "Reading by juz",
  continueReading: "",
  fullQuran: "The whole Quran, one surah after another",
};

const MODE_IDS = new Set<string>([
  "singleAyah",
  "ayahRange",
  "fullSurah",
  "juz",
  "continueReading",
  "fullQuran",
]);

function coerceParam(raw: string | string[] | undefined): string | undefined {
  if (typeof raw === "string") return raw;
  return Array.isArray(raw) ? raw[0] : undefined;
}

function parseReadingMode(raw: string | string[] | undefined): QuranReadingModeId | null {
  const s = coerceParam(raw)?.trim();
  return s && MODE_IDS.has(s) ? (s as QuranReadingModeId) : null;
}

function QuranReaderRouteInner() {
  const { surah: surahRaw, ayahStart: ayahStartRawQ, ayahEnd: ayahEndRawQ, mode: modeRaw, reflect: reflectRaw } =
    useLocalSearchParams<{
      surah: string | string[];
      ayahStart?: string | string[];
      ayahEnd?: string | string[];
      mode?: string | string[];
      reflect?: string | string[];
    }>();
  const router = useRouter();
  const navigation = useNavigation();
  const { c, gutter } = useTheme();
  const { openPaywall } = usePremium();
  const { canUseOfflineQuranAudio } = usePremiumFeatureFlags();
  const offlineAudioUnlocked = canUseOfflineQuranAudio;
  const sidRaw = coerceParam(surahRaw);
  const chapterNum = Number(sidRaw);
  const chapterId =
    Number.isFinite(chapterNum) && chapterNum >= 1 && chapterNum <= 114
      ? Math.trunc(chapterNum)
      : null;

  const { data: chData } = useChapters();
  const chapterMeta = useMemo(
    () => chData?.chapters.find((c) => c.id === chapterId),
    [chData?.chapters, chapterId],
  );

  const readingModeParsed = useMemo(() => parseReadingMode(modeRaw), [modeRaw]);

  const ayahStartQ = useMemo(() => {
    const raw = coerceParam(ayahStartRawQ);
    if (raw == null) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(1, Math.trunc(n)) : null;
  }, [ayahStartRawQ]);

  const ayahEndQ = useMemo(() => {
    const raw = coerceParam(ayahEndRawQ);
    if (raw == null) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(1, Math.trunc(n)) : null;
  }, [ayahEndRawQ]);

  const ayahRange = useMemo(
    () =>
      resolveAyahRangeForReader({
        readingMode: readingModeParsed,
        ayahStart: ayahStartQ,
        ayahEnd: ayahEndQ,
      }),
    [ayahStartQ, ayahEndQ, readingModeParsed],
  );

  const readingModeLabel = useMemo(() => {
    if (readingModeParsed) return READER_MODE_LABELS[readingModeParsed];
    if (ayahRange) return "Selected ayahs";
    return null;
  }, [readingModeParsed, ayahRange]);

  const versesQ = useChapterVerses(chapterId);

  const [cached, setCached] = useState<{ chapterId: number; payload: ChapterVersesResponse | null } | null>(null);
  const cachedPayload = cached?.chapterId === chapterId ? cached.payload : null;
  const [resume, setResume] = useState<{ chapterId: number; ayah: number | null } | null>(null);
  const resumeAyah = ayahStartQ ?? (resume?.chapterId === chapterId ? resume.ayah : null);

  useEffect(() => {
    setActivityFlag("reading", true);
    return () => setActivityFlag("reading", false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (chapterId == null) return;
      let cancelled = false;
      void Promise.all([readCachedChapterVerses(chapterId), readMobileQuranPrefs()]).then(([payload, prefs]) => {
        if (cancelled) return;
        const wanted = prefs.translationId ?? DEFAULT_TRANSLATION_ID;
        setCached({
          chapterId,
          payload: cachedVersesMatchTranslation(payload, wanted) ? payload : null,
        });
      }).catch(() => {});
      return () => { cancelled = true; };
    }, [chapterId]),
  );

  useEffect(() => {
    if (chapterId == null) return;
    if (ayahStartQ != null) return;
    let cancelled = false;
    void readContinueReading().then((c) => {
      if (!cancelled) setResume({ chapterId, ayah: c?.surahId === chapterId ? c.ayah : null });
    });
    return () => { cancelled = true; };
  }, [chapterId, ayahStartQ]);

  const effectiveVersesPayload = versesQ.data?.verses?.length
    ? versesQ.data
    : cachedPayload?.verses?.length
      ? cachedPayload
      : null;

  const showOfflineRibbon =
    Boolean(effectiveVersesPayload?.verses?.length) &&
    (versesQ.isError ||
      (Boolean(cachedPayload?.verses?.length) && versesQ.isFetching && !versesQ.data?.verses?.length));

  if (chapterId == null) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
        <View style={{ padding: gutter, gap: 12 }}>
          <Text variant="heading">Surah</Text>
          <Text variant="secondary">Pick a surah from the list.</Text>
          <Button kind="quiet" label="Back" onPress={() => safeBack(router, navigation, "/(tabs)/quran")} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <QuranSurahReader
      key={`${chapterId}:${ayahStartQ ?? ""}:${ayahEndQ ?? ""}:${readingModeParsed ?? ""}`}
      chapterId={chapterId}
      chapterMeta={chapterMeta ?? null}
      effectivePayload={effectiveVersesPayload}
      versesPending={versesQ.isPending}
      versesHadError={versesQ.isError}
      hadCachedVersesFile={Boolean(cachedPayload?.verses?.length)}
      initialResumeAyah={resumeAyah}
      openReflection={coerceParam(reflectRaw) === "1"}
      showOfflineRibbon={showOfflineRibbon}
      offlineAudioUnlocked={offlineAudioUnlocked}
      onRequestOfflineAudioPremium={() => openPaywall("offline_quran_audio")}
      ayahRange={ayahRange}
      readingMode={readingModeParsed}
      readingModeLabel={readingModeLabel}
    />
  );
}

export default function QuranReaderRoute() {
  return (
    <ScreenErrorBoundary scope="quran-reader">
      <QuranReaderRouteInner />
    </ScreenErrorBoundary>
  );
}
