import AsyncStorage from "@react-native-async-storage/async-storage";
import { localVerseKey } from "@shared/ayah-note";
import { useMobileSession } from "../../hooks/useMobileSession";
import { useFocusEffect } from "expo-router";
import { isLoaded } from "expo-font";
import { AyahShareSheet } from "../mihrab/AyahShareSheet";
import { AyahReflectionSheet } from "./AyahReflectionSheet";
import { useNavigation, useRouter } from "expo-router";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  FlatList,
  Share,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { shareableAyah } from "@shared/ayah-share";

import type { Chapter, ChapterVersesResponse, VerseDto } from "../../api/types";
import { Button } from "../../design-system/Button";
import { HeaderBar } from "../../design-system/Chrome";
import { AyahBlock, type AyahAction, type AyahContent } from "../../design-system/Quran";
import { ErrorNote, Skeleton, StateMessage } from "../../design-system/Status";
import { ArabicText, Text } from "../../design-system/Text";
import { useTheme } from "../../theme/ThemeProvider";
import { apiUrl } from "../../lib/apiBase";
import { useQuranPlayback } from "../../context/QuranPlaybackContext";
import { estimateJuz } from "../../lib/quran/juz-meta";
import { cacheVerseAudioIfNeeded, prefetchAyahWindow } from "../../lib/quran/audio-cache";
import type { QuranPreferenceContract } from "../../contracts/quran-preferences";
import { writeContinueReading } from "../../lib/quran-continue-reading";
import { readMobileQuranPrefs } from "../../lib/mobile-quran-prefs";
import { safeBack } from "../../lib/navigation/safe-back";
import {
  addQuranBookmark,
  ayahKey,
  getQuranReadingProgress,
  mergeReadingProgress,
  recordReadingPosition,
  removeQuranBookmarkForAyah,
} from "../../services/quranReadingService";
import type { QuranReadingModeId } from "../../types/quran-reading";

type Props = {
  chapterId: number;
  chapterMeta: Chapter | null;
  effectivePayload: ChapterVersesResponse | null;
  versesPending: boolean;
  versesHadError: boolean;
  hadCachedVersesFile: boolean;
  initialResumeAyah: number | null;
  showOfflineRibbon: boolean;
  /** Surah prefetch + explicit save bundles (RevenueCat). */
  offlineAudioUnlocked: boolean;
  onRequestOfflineAudioPremium: () => void;
  /** When set, only verses in [start … end of surah] are shown (`end` omitted = through last ayah). */
  ayahRange?: { start: number; end?: number | null } | null;
  readingMode?: QuranReadingModeId | null;
  /** Short label surfaced under surah heading (guided reading). */
  readingModeLabel?: string | null;
};

/** Scroll + verse UI for one surah. Immersion, prefetch, playback controls. Restores the saved verse after native layout. */
export function QuranSurahReader({
  chapterId,
  chapterMeta,
  effectivePayload,
  versesPending,
  versesHadError,
  hadCachedVersesFile,
  initialResumeAyah,
  showOfflineRibbon,
  offlineAudioUnlocked,
  onRequestOfflineAudioPremium,
  ayahRange = null,
  readingMode = null,
  readingModeLabel = null,
}: Props) {
  const router = useRouter();
  const navigation = useNavigation();
  const scrollRef = useRef<FlatList<VerseDto>>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const target = useRef<number | null>(null);
  const attempts = useRef(0);
  const userScrolled = useRef(false);
  const restored = useRef(false);
  const [selectedVerse, setSelectedVerse] = useState<VerseDto | null>(null);
  const [sharePreview, setSharePreview] = useState<null | {
    ayah: AyahContent;
    surahName: string;
    message: string;
  }>(null);
  const [sheetStudy, setSheetStudy] = useState(false);
  const [expandedVerseKey, setExpandedVerseKey] = useState<string | null>(null);
  const { c, gutter } = useTheme();
  const session = useMobileSession();
  const owner = session.session?.user.id ?? null;
  const [noted, setNoted] = useState<{ owner: string | null; verses: Set<number> } | null>(null);
  useFocusEffect(useCallback(() => {
    if (!session.ready || selectedVerse) return;
    let active = true;
    void AsyncStorage.getAllKeys().then(keys => {
      if (!active) return;
      const verses = new Set<number>();
      for (const key of keys) {
        const ref = localVerseKey(owner, key);
        if (ref?.chapter === chapterId) verses.add(ref.verse);
      }
      setNoted({ owner, verses });
    }).catch(() => { if (active) setNoted(null); });
    return () => { active = false; };
  }, [session.ready, owner, chapterId, selectedVerse]));
  const [prefs, setPrefs] = useState<QuranPreferenceContract | null>(null);
  const [translationsRevealed, setTranslationsRevealed] = useState(true);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [showImlaei, setShowImlaei] = useState(false);
  const [bookmarkKeys, setBookmarkKeys] = useState<ReadonlySet<string>>(() => new Set());
  const {
    playVerse,
    pause,
    resume,
    playing,
    busy: playbackBusy,
    current,
    reciterIdEffective,
    hasActiveMiniStrip,
  } = useQuranPlayback();
  const lastScrolledPlaybackAyah = useRef<number | null>(null);

  useEffect(() => {
    void readMobileQuranPrefs().then(setPrefs);
  }, []);

  useEffect(() => {
    void getQuranReadingProgress().then((p) => {
      setBookmarkKeys(new Set((p.bookmarks ?? []).map((b) => ayahKey(b.surahId, b.ayah))));
    });
  }, [chapterId]);

  useEffect(() => {
    if (!chapterId || !readingMode) return;
    const endResolved =
      ayahRange?.end != null && Number.isFinite(ayahRange.end)
        ? Math.trunc(ayahRange.end as number)
        : chapterMeta?.versesCount ?? ayahRange?.start ?? 1;
    const selectedRange =
      ayahRange != null
        ? {
            surahId: chapterId,
            startAyah: Math.max(1, ayahRange.start),
            endAyah: Math.max(ayahRange.start, endResolved),
          }
        : null;
    void mergeReadingProgress({
      readingMode,
      selectedRange,
    });
  }, [chapterId, readingMode, ayahRange, chapterMeta?.versesCount]);
  const wifiOnly = prefs?.audioWifiOnly ?? false;
  const maxMb = prefs?.audioMaxCacheMb ?? 200;
  const reciter = (prefs?.reciterId?.trim() || reciterIdEffective) as string;

  const immersive = Boolean(prefs?.immersiveReading);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: !immersive });
  }, [immersive, navigation]);

  useEffect(() => {
    if (immersive) setTranslationsRevealed(false);
    else setTranslationsRevealed(true);
  }, [immersive]);

  const versesView = useMemo(() => {
    const all = effectivePayload?.verses;
    if (!all?.length) return [];
    if (!ayahRange) return all;
    const hi =
      ayahRange.end != null && Number.isFinite(ayahRange.end)
        ? (ayahRange.end as number)
        : Number.POSITIVE_INFINITY;
    return all.filter((v) => v.verseNumber >= ayahRange.start && v.verseNumber <= hi);
  }, [effectivePayload?.verses, ayahRange]);

  const verseCountFull = chapterMeta?.versesCount ?? effectivePayload?.verses?.length ?? 0;

  const resumeAyah = useMemo(() => {
    if (!versesView.length) return null;
    const raw = initialResumeAyah ?? ayahRange?.start ?? versesView[0].verseNumber;
    return versesView.find((v) => v.verseNumber >= raw)?.verseNumber ?? versesView[versesView.length - 1].verseNumber;
  }, [versesView, initialResumeAyah, ayahRange]);

  const cancelJump = useCallback(() => {
    if (retryTimer.current != null) clearTimeout(retryTimer.current);
    retryTimer.current = null;
    target.current = null;
  }, []);

  const positionTarget = useCallback(() => {
    const index = target.current;
    if (index === null || !scrollRef.current) return;
    scrollRef.current.scrollToIndex({ index, animated: false, viewOffset: 8 });
  }, []);

  const jumpToSaved = useCallback((explicit = false) => {
    if (!initialResumeAyah || !scrollRef.current || (!explicit && (restored.current || userScrolled.current))) return;
    const index = versesView.findIndex(v => v.verseNumber === resumeAyah);
    if (index <= 0) return;
    cancelJump();
    restored.current = true;
    attempts.current = 0;
    target.current = index;
    positionTarget();
  }, [initialResumeAyah, resumeAyah, versesView, cancelJump, positionTarget]);

  useEffect(() => {
    if (!current || current.surahId !== chapterId) return;
    const ayah = current.ayah;
    if (lastScrolledPlaybackAyah.current === ayah) return;
    lastScrolledPlaybackAyah.current = ayah;
    const index = versesView.findIndex((v) => v.verseNumber === ayah);
    if (index < 0 || !scrollRef.current) return;
    cancelJump();
    target.current = index;
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToIndex({
        index,
        animated: true,
        viewPosition: 0.25,
      });
    });
    setExpandedVerseKey(`${chapterId}:${ayah}`);
  }, [cancelJump, chapterId, current, versesView]);

  useEffect(() => () => cancelJump(), [cancelJump]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => jumpToSaved());
    return () => cancelAnimationFrame(frame);
  }, [jumpToSaved]);

  const verseCount = verseCountFull;

  const onScroll = useCallback((_e: NativeSyntheticEvent<NativeScrollEvent>) => {}, []);

  useEffect(() => {
    if (!offlineAudioUnlocked || !chapterId || !effectivePayload?.verses?.length || !prefs) return;
    const pivot = resumeAyah ?? 1;
    const list: number[] = [];
    for (let d = -2; d <= 2; d++) {
      const a = pivot + d;
      if (a >= 1 && a <= verseCount) list.push(a);
    }
    void prefetchAyahWindow(reciter, chapterId, list, {
      audioWifiOnly: prefs.audioWifiOnly ?? false,
      maxCacheMb: prefs.audioMaxCacheMb ?? 200,
    });
  }, [
    offlineAudioUnlocked,
    chapterId,
    effectivePayload?.verses?.length,
    prefs,
    reciter,
    resumeAyah,
    verseCount,
  ]);

  async function onDownloadSurahAudio() {
    if (!offlineAudioUnlocked) {
      onRequestOfflineAudioPremium();
      return;
    }
    if (!effectivePayload?.verses?.length || !prefs || downloadBusy) return;
    setDownloadBusy(true);
    try {
      for (const v of effectivePayload.verses) {
        await cacheVerseAudioIfNeeded({
          reciterId: reciter,
          surah: chapterId,
          ayah: v.verseNumber,
          audioWifiOnly: wifiOnly,
          maxCacheMb: maxMb,
        });
        await new Promise((r) => setTimeout(r, 50));
      }
    } finally {
      setDownloadBusy(false);
    }
  }

  const approxJuz = resumeAyah != null ? estimateJuz(chapterId, resumeAyah) : null;

  const hasAnyImlaei = useMemo(
    () => versesView.some((v) => Boolean(v.textImlaei)),
    [versesView],
  );

  const verseToContent = useCallback((v: VerseDto): AyahContent => {
    const tr = v.translations[0];
    return {
      verseKey: `${chapterId}:${v.verseNumber}`,
      arabic: v.textUthmani,
      translation: tr?.text?.trim() ?? "",
      source: tr?.resourceName?.trim() || "Translation",
      transliteration: v.textImlaei ?? undefined,
    };
  }, [chapterId]);

  const persistReadingSpot = useCallback(
    (ayah: number) => {
      void writeContinueReading({ surahId: chapterId, ayah });
      void recordReadingPosition(chapterId, ayah, estimateJuz(chapterId, ayah));
    },
    [chapterId],
  );

  const toggleBookmark = useCallback(
    async (ayah: number) => {
      const k = ayahKey(chapterId, ayah);
      if (bookmarkKeys.has(k)) {
        await removeQuranBookmarkForAyah(chapterId, ayah);
        setBookmarkKeys((prev) => {
          const n = new Set(prev);
          n.delete(k);
          return n;
        });
        return;
      }
      await addQuranBookmark(chapterId, ayah);
      setBookmarkKeys((prev) => new Set(prev).add(k));
    },
    [bookmarkKeys, chapterId],
  );

  const onAyahAction = useCallback(
    (verseKey: string, action: AyahAction) => {
      const ayah = Number(verseKey.split(":")[1]);
      const v = versesView.find((row) => row.verseNumber === ayah);
      if (!v) return;
      persistReadingSpot(ayah);
      if (action === "reflect") {
        setSheetStudy(false);
        setSelectedVerse(v);
        return;
      }
      if (action === "tafsir") {
        setSheetStudy(true);
        setSelectedVerse(v);
        return;
      }
      if (action === "bookmark") {
        void toggleBookmark(ayah);
        return;
      }
      if (action === "listen") {
        const active =
          current?.surahId === chapterId && current.ayah === ayah;
        if (active && playing) void pause();
        else if (active) void resume();
        else if (!playbackBusy) {
          lastScrolledPlaybackAyah.current = null;
          void playVerse({
            surahId: chapterId,
            ayah,
            verseCount,
            reciterId: reciter,
            chapterTitle: chapterMeta?.nameSimple,
          });
        }
        return;
      }
      if (action === "share") {
        void (async () => {
          try {
            const response = await fetch(
              apiUrl(
                "/api/quran/verse/" +
                  encodeURIComponent(`${chapterId}:${ayah}`) +
                  "?translations=20",
              ),
            );
            if (!response.ok) throw new Error("unavailable");
            const card = shareableAyah(chapterId, ayah, await response.json());
            const content = verseToContent(v);
            const message =
              card?.message ??
              [content.arabic, content.translation, `Quran ${verseKey} · ${content.source}`]
                .filter(Boolean)
                .join("\n\n");
            setSharePreview({
              ayah: content,
              surahName: chapterMeta?.nameSimple ?? `Surah ${chapterId}`,
              message,
            });
          } catch {
            Alert.alert("Could not share", "Try again when you have a calm connection.");
          }
        })();
      }
    },
    [
      chapterId,
      chapterMeta?.nameSimple,
      current,
      pause,
      playbackBusy,
      persistReadingSpot,
      playVerse,
      playing,
      reciter,
      resume,
      toggleBookmark,
      verseCount,
      verseToContent,
      versesView,
    ],
  );

  const renderVerseRow = useCallback(
    ({ item: v, index }: { item: VerseDto; index: number }) => {
      const key = `${chapterId}:${v.verseNumber}`;
      const bookmarked = bookmarkKeys.has(ayahKey(chapterId, v.verseNumber));
      const hasNote = Boolean(noted && noted.owner === owner && noted.verses.has(v.verseNumber));
      const isActive =
        current?.surahId === chapterId && current.ayah === v.verseNumber;
      const isPlaying = isActive && playing;
      return (
        <View>
          <AyahBlock
            ayah={verseToContent(v)}
            selected={expandedVerseKey === key}
            active={isActive}
            playing={isPlaying}
            bookmarked={bookmarked}
            hasNote={hasNote}
            showTransliteration={showImlaei}
            showTranslation={!immersive || translationsRevealed}
            onToggle={(verseKey) => {
              const ayah = Number(verseKey.split(":")[1]);
              persistReadingSpot(ayah);
              setExpandedVerseKey((prev) => (prev === verseKey ? null : verseKey));
            }}
            onAction={onAyahAction}
            onOpenNote={(verseKey) => {
              const ayah = Number(verseKey.split(":")[1]);
              const row = versesView.find((x) => x.verseNumber === ayah);
              if (!row) return;
              setSheetStudy(false);
              setSelectedVerse(row);
            }}
          />
          {index < versesView.length - 1 && immersive ? <View style={{ height: 16 }} /> : null}
        </View>
      );
    },
    [
      bookmarkKeys,
      chapterId,
      current,
      expandedVerseKey,
      immersive,
      noted,
      onAyahAction,
      owner,
      persistReadingSpot,
      playing,
      showImlaei,
      translationsRevealed,
      verseToContent,
      versesView.length,
    ],
  );

  const edges = immersive ? (["top", "left", "right"] as const) : (["bottom", "left", "right"] as const);
  const surahTitle = chapterMeta?.nameSimple ?? `Surah ${chapterId}`;

  if (!effectivePayload?.verses?.length) {
    if (versesPending) {
      return (
        <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={edges}>
          <View style={{ paddingHorizontal: gutter, paddingTop: 12 }}>
            {immersive ? <HeaderBar title={surahTitle} onBack={() => safeBack(router, navigation, "/(tabs)/quran")} /> : null}
            <Text variant="title">{surahTitle}</Text>
            <View style={{ marginTop: 24, gap: 10 }}>
              <Skeleton height={72} />
              <Skeleton height={14} width="52%" />
            </View>
            <Text variant="secondary" style={{ marginTop: 16 }}>Unfolding verses thoughtfully…</Text>
          </View>
        </SafeAreaView>
      );
    }

    const calmOffline = versesHadError && !hadCachedVersesFile;

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={edges}>
        <View style={{ paddingHorizontal: gutter }}>
          {immersive ? <HeaderBar title={surahTitle} onBack={() => safeBack(router, navigation, "/(tabs)/quran")} /> : null}
          <StateMessage
            title={calmOffline ? "Not saved offline yet" : "No verses yet"}
            body={
              calmOffline
                ? "Open once when you have a calm connection — we keep a reverent copy on this device."
                : "This surah has nothing to show right now."
            }
            action="Back to list"
            onAction={() => safeBack(router, navigation, "/(tabs)/quran")}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!versesView.length) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={edges}>
        <View style={{ paddingHorizontal: gutter }}>
          <StateMessage
            title="Empty reading window"
            body="Widen your ayah range or pick another chapter."
            action="Reading hub"
            onAction={() => safeBack(router, navigation, "/quran/reading")}
          />
        </View>
      </SafeAreaView>
    );
  }

  const translationSource = versesView[0]?.translations[0]?.resourceName?.trim();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={edges}>
      <FlatList<VerseDto>
        ref={scrollRef}
        data={versesView}
        keyExtractor={verse => verse.verseKey}
        renderItem={renderVerseRow}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        removeClippedSubviews={false}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          if (target.current !== index) return;
          if (++attempts.current > 5) { cancelJump(); return; }
          scrollRef.current?.scrollToOffset({ offset: index * (averageItemLength || 260), animated: false });
          retryTimer.current = setTimeout(positionTarget, 140 * attempts.current);
        }}
        onScrollBeginDrag={() => { userScrolled.current = true; cancelJump(); }}
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingTop: immersive ? 8 : 4,
          paddingBottom: hasActiveMiniStrip ? 196 : 160,
        }}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        ListHeaderComponent={(
          <View style={{ gap: 14, marginBottom: 8 }}>
            {immersive ? (
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Button
                  kind="text"
                  label="Back"
                  onPress={() => safeBack(router, navigation, "/(tabs)/quran")}
                  style={{ alignSelf: "flex-start" }}
                />
                <Pressable
                  accessibilityRole="button"
                  style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 8 }}
                  onPress={() => router.push("/quran/settings")}
                >
                  <Text tone="emerald" style={{ fontWeight: "700", fontSize: 21 }}>Aa</Text>
                </Pressable>
              </View>
            ) : null}
            {chapterMeta?.nameArabic ? (
              <ArabicText scaled={false} size={28} center>
                {chapterMeta.nameArabic}
              </ArabicText>
            ) : null}
            <Text variant="subheading" center>
              {chapterMeta?.translatedName ?? surahTitle}
            </Text>
            <Text variant="small" center>
              {chapterMeta?.revelationPlace ? `${chapterMeta.revelationPlace}, ` : ""}
              {verseCount} ayahs
              {approxJuz != null ? ` · approx. Juz ${approxJuz}` : ""}
            </Text>
            {translationSource ? (
              <Text variant="small" center>
                Translation: {translationSource}
              </Text>
            ) : null}
            {readingModeLabel ? (
              <Text variant="small" tone="emerald" center style={{ fontWeight: "600" }}>
                {readingModeLabel}
              </Text>
            ) : null}
            {immersive ? (
              <Button
                kind="quiet"
                label={translationsRevealed ? "Calm Arabic" : "Show translation"}
                onPress={() => setTranslationsRevealed((t) => !t)}
              />
            ) : null}
            {initialResumeAyah != null && resumeAyah != null && resumeAyah !== versesView[0]?.verseNumber ? (
              <Button kind="quiet" label={`Return to ayah ${resumeAyah}`} onPress={() => jumpToSaved(true)} />
            ) : null}
            {hasAnyImlaei ? (
              <Button
                kind="text"
                label={showImlaei ? "Hide simple Arabic" : "Show simple Arabic"}
                onPress={() => setShowImlaei((x) => !x)}
              />
            ) : null}
            <Button
              kind="quiet"
              busy={downloadBusy}
              label={
                offlineAudioUnlocked
                  ? downloadBusy
                    ? "Preparing audio…"
                    : "Save surah audio"
                  : "Save surah audio (Plus)"
              }
              onPress={() => void onDownloadSurahAudio()}
            />
            <Text variant="small" center>
              {offlineAudioUnlocked
                ? "Audio caches on this device for steadier listening — nothing uploads unless you share."
                : "Offline surah audio bundles are part of DeenNotes Plus. Streaming stays free."}
            </Text>
            {wifiOnly ? <Text variant="small" center>Wi‑Fi only downloads are on in settings.</Text> : null}
            {showOfflineRibbon ? (
              <ErrorNote>
                {versesHadError
                  ? "Showing an offline copy from this device — change translation when you are back online."
                  : "Updating… meanwhile here is what we kept on this phone."}
              </ErrorNote>
            ) : null}
          </View>
        )}
        ListFooterComponent={
          <Button
            kind="text"
            label="Back to list"
            onPress={() => safeBack(router, navigation, "/(tabs)/quran")}
            style={{ marginTop: 20, marginBottom: 12 }}
          />
        }
      />
      {sharePreview ? (
        <AyahShareSheet
          open
          ayah={sharePreview.ayah}
          surahName={sharePreview.surahName}
          onClose={() => setSharePreview(null)}
          onShareText={() => {
            void Share.share({ message: sharePreview.message })
              .catch(() => Alert.alert("Could not share", "Try again when you have a calm connection."))
              .finally(() => setSharePreview(null));
          }}
        />
      ) : null}
      {selectedVerse ? (
        <AyahReflectionSheet
          chapter={chapterId}
          verse={selectedVerse}
          initialStudy={sheetStudy}
          close={() => {
            setSelectedVerse(null);
            setSheetStudy(false);
          }}
          compose={() => {
            const ayah = selectedVerse.verseNumber;
            setSelectedVerse(null);
            setSheetStudy(false);
            router.push({
              pathname: "/compose/quran_reflection",
              params: { surah: String(chapterId), ayah: String(ayah) },
            });
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}
