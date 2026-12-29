import AsyncStorage from "@react-native-async-storage/async-storage";
import { localVerseKey } from "@shared/ayah-note";
import { useMobileSession } from "../../hooks/useMobileSession";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { AyahShareSheet } from "../mihrab/AyahShareSheet";
import { AyahReflectionSheet } from "./AyahReflectionSheet";
import {
  type ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Pressable,
  FlatList,
  Share,
  View,
  type ListViewToken,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { shareableAyah } from "@shared/ayah-share";
import { readableTranslationText } from "../../lib/quran/normalize-verses";

import type { Chapter, ChapterVersesResponse, VerseDto } from "../../api/types";
import { Button } from "../../design-system/Button";
import { HeaderBar } from "../../design-system/Chrome";
import { Row, Section } from "../../design-system/Row";
import { Sheet } from "../../design-system/Sheet";
import { useReadingSize } from "../../hooks/useReadingSize";
import { READING_SIZE_OPTIONS } from "../../lib/reading-size-storage";
import { AyahBlock, type AyahAction, type AyahContent } from "../../design-system/Quran";
import { ErrorNote, Skeleton, StateMessage } from "../../design-system/Status";
import { ArabicText, Text } from "../../design-system/Text";
import { useTheme } from "../../theme/ThemeProvider";
import { apiUrl } from "../../lib/apiBase";
import { useQuranPlayback } from "../../context/QuranPlaybackContext";
import { surahName } from "../../lib/quran/surah-names";
import { estimateJuz } from "../../lib/quran/juz-meta";
import { showToast } from "../../lib/toast";
import { cacheVerseAudioIfNeeded, prefetchAyahWindow } from "../../lib/quran/audio-cache";
import type { QuranPreferenceContract } from "../../contracts/quran-preferences";
import { placeStep } from "../../lib/quran/place-step";
import { markTodayRhythm } from "../../lib/today-rhythm-storage";
import { writeContinueReading } from "../../lib/quran-continue-reading";
import { readMobileQuranPrefs, writeMobileQuranPrefs } from "../../lib/mobile-quran-prefs";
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
  /** Opens the writing sheet for the resumed ayah once its text is here. */
  openReflection?: boolean;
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

/** The source sends "makkah" or "madinah". */
function placeName(raw?: string | null): string {
  const place = raw?.trim() ?? "";
  if (/^mak+ah$|^mecca/i.test(place)) return "Makkah";
  if (/^mad[ie]nah?$|^medina/i.test(place)) return "Madinah";
  return place;
}

/** Scroll + verse UI for one surah. Immersion, prefetch, playback controls. Restores the saved verse after native layout. */
export function QuranSurahReader({
  chapterId,
  chapterMeta,
  effectivePayload,
  versesPending,
  versesHadError,
  hadCachedVersesFile,
  initialResumeAyah,
  openReflection = false,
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
  const settled = useRef(0);
  const offset = useRef(0);
  const frame = useRef<ComponentRef<typeof View>>(null);
  const rows = useRef(new Map<number, ComponentRef<typeof View>>());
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
  const [translationsOverride, setTranslationsOverride] = useState<boolean | null>(null);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  /** The Plus page is a full-screen page, so the sheet has to be gone before it can open. */
  const plusAfterSheet = useRef(false);
  const { readingSize, setReadingSize } = useReadingSize();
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
  const followPlayback = useRef(true);
  const [followPlaybackUi, setFollowPlaybackUi] = useState(true);

  useFocusEffect(
    useCallback(() => {
      void readMobileQuranPrefs().then(setPrefs);
    }, []),
  );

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
  const showImlaei = Boolean(prefs?.simpleArabic);
  const toggleImlaei = () => {
    const simpleArabic = !showImlaei;
    setPrefs((prev) => (prev ? { ...prev, simpleArabic } : prev));
    void writeMobileQuranPrefs({ simpleArabic }).catch(() => {});
  };

  const translationsRevealed = translationsOverride ?? !immersive;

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

  const [reflectionOffered, setReflectionOffered] = useState(!openReflection);
  if (!reflectionOffered && resumeAyah != null) {
    setReflectionOffered(true);
    setSelectedVerse(versesView.find((v) => v.verseNumber === resumeAyah) ?? null);
  }

  const cancelJump = useCallback(() => {
    if (retryTimer.current != null) clearTimeout(retryTimer.current);
    retryTimer.current = null;
    target.current = null;
  }, []);

  const positionRef = useRef<() => void>(() => {});
  const positionTarget = useCallback(() => {
    const index = target.current;
    if (index === null || !scrollRef.current || !frame.current) return;
    /** Row heights are guesses until a row is drawn, so look at where the ayah really is and correct until it holds still. */
    const next = (rowTop: number | null) => {
      if (target.current !== index) return;
      const step = placeStep({ rowTop, offset: offset.current, settled: settled.current, attempts: ++attempts.current });
      settled.current = step.settled;
      if (step.done) { cancelJump(); return; }
      if (step.offset != null) scrollRef.current?.scrollToOffset({ offset: step.offset, animated: false });
      else if (rowTop === null) scrollRef.current?.scrollToIndex({ index, animated: false, viewOffset: 8 });
      retryTimer.current = setTimeout(() => positionRef.current(), 90);
    };
    const row = rows.current.get(index);
    if (!row) { next(null); return; }
    frame.current.measureInWindow((_x, top) => row.measureInWindow((_rx, rowTop, _w, height) => next(height > 0 ? rowTop - top : null)));
  }, [cancelJump]);
  useEffect(() => { positionRef.current = positionTarget; }, [positionTarget]);

  const jumpToSaved = useCallback((explicit = false) => {
    if (!initialResumeAyah || !scrollRef.current || (!explicit && (restored.current || userScrolled.current))) return;
    const index = versesView.findIndex(v => v.verseNumber === resumeAyah);
    if (index <= 0) return;
    cancelJump();
    restored.current = true;
    attempts.current = 0;
    settled.current = 0;
    target.current = index;
    positionTarget();
  }, [initialResumeAyah, resumeAyah, versesView, cancelJump, positionTarget]);

  useEffect(() => {
    if (!current || current.surahId !== chapterId) {
      lastScrolledPlaybackAyah.current = null;
      followPlayback.current = true;
      return;
    }
    const ayah = current.ayah;
    if (!followPlayback.current || lastScrolledPlaybackAyah.current === ayah) return;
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
  }, [cancelJump, chapterId, current, versesView]);

  useEffect(() => () => cancelJump(), [cancelJump]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => jumpToSaved());
    return () => cancelAnimationFrame(frame);
  }, [jumpToSaved]);

  const verseCount = verseCountFull;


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
      plusAfterSheet.current = true;
      setAppearanceOpen(false);
      return;
    }
    if (!effectivePayload?.verses?.length || !prefs || downloadBusy) return;
    setDownloadBusy(true);
    let saved = 0;
    let missed = 0;
    let outcome = "";
    try {
      for (const v of effectivePayload.verses) {
        const result = await cacheVerseAudioIfNeeded({
          reciterId: reciter,
          surah: chapterId,
          ayah: v.verseNumber,
          audioWifiOnly: wifiOnly,
          maxCacheMb: maxMb,
        });
        if (result.skippedWifi) {
          outcome = "Waiting for Wi-Fi. You can change this in Settings.";
          break;
        }
        if (result.ok) {
          saved++;
          missed = 0;
        } else if (result.error !== "in_flight" && ++missed >= 3) break;
        await new Promise((r) => setTimeout(r, 50));
      }
      const total = effectivePayload.verses.length;
      showToast(outcome || (saved === total ? "The recitation is saved on this phone" : `Saved ${saved} of ${total} ayahs. Tap again to finish.`));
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
      translation: readableTranslationText(tr?.text),
      source: tr?.resourceName?.trim() || "Translation",
      transliteration: v.textImlaei ?? undefined,
    };
  }, [chapterId]);

  const persistReadingSpot = useCallback(
    (ayah: number) => {
      void writeContinueReading({ surahId: chapterId, ayah });
      void recordReadingPosition(chapterId, ayah, estimateJuz(chapterId, ayah));
      void markTodayRhythm("quran");
    },
    [chapterId],
  );

  const topAyah = useRef<number | null>(null);
  const spotTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [viewability] = useState({ itemVisiblePercentThreshold: 35, minimumViewTime: 250 });
  const spotRef = useRef(persistReadingSpot);
  useEffect(() => {
    spotRef.current = persistReadingSpot;
  }, [persistReadingSpot]);
  /** Keeps the place as the person reads. Only their own scrolling moves it, never a jump or the recitation. */
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems.find((row) => row.isViewable)?.item.verseNumber as number | undefined;
    if (!first || !userScrolled.current || topAyah.current === first) return;
    topAyah.current = first;
    if (spotTimer.current) clearTimeout(spotTimer.current);
    spotTimer.current = setTimeout(() => {
      spotTimer.current = null;
      spotRef.current(first);
    }, 600);
  }, []);
  useEffect(
    () => () => {
      if (!spotTimer.current) return;
      clearTimeout(spotTimer.current);
      if (topAyah.current) spotRef.current(topAyah.current);
    },
    [],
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
          followPlayback.current = true;
          setFollowPlaybackUi(true);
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
            const prefs = await readMobileQuranPrefs();
            const translationId = prefs.translationId ?? 20;
            const response = await fetch(
              apiUrl(
                "/api/quran/verse/" +
                  encodeURIComponent(`${chapterId}:${ayah}`) +
                  `?translations=${translationId}`,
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
              surahName: chapterMeta?.nameSimple ?? surahName(chapterId),
              message,
            });
          } catch {
            Alert.alert("Could not share", "Check your connection and try again.");
          }
        })();
      }
    },
    [
      chapterId,
      chapterMeta,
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
        <View collapsable={false} ref={(row) => { if (row) rows.current.set(index, row); else rows.current.delete(index); }}>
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
      versesView,
    ],
  );

  const edges = ["left", "right"] as const;
  const surahTitle = chapterMeta?.nameSimple ?? surahName(chapterId);

  if (!effectivePayload?.verses?.length) {
    if (versesPending) {
      return (
        <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={edges}>
          <HeaderBar title={surahTitle} onBack={() => safeBack(router, navigation, "/(tabs)/quran")} />
          <View style={{ paddingHorizontal: gutter, paddingTop: 12 }}>
            <Text variant="title">{surahTitle}</Text>
            <View style={{ marginTop: 24, gap: 10 }}>
              <Skeleton height={72} />
              <Skeleton height={14} width="52%" />
            </View>
            <Text variant="secondary" style={{ marginTop: 16 }}>Opening the surah…</Text>
          </View>
        </SafeAreaView>
      );
    }

    const calmOffline = versesHadError && !hadCachedVersesFile;

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={edges}>
        <HeaderBar title={surahTitle} onBack={() => safeBack(router, navigation, "/(tabs)/quran")} />
        <View style={{ paddingHorizontal: gutter }}>
          <StateMessage
            title={calmOffline ? "You are offline" : "This surah did not load"}
            body={
              calmOffline
                ? `${surahTitle} is not saved on this phone yet. Open it once with a connection and it stays here.`
                : "Nothing was lost. Check your connection and try again."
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
        <HeaderBar title={surahTitle} onBack={() => safeBack(router, navigation, "/(tabs)/quran")} />
        <View style={{ paddingHorizontal: gutter }}>
          <StateMessage
            title="No ayahs in this range"
            body="Choose a wider range or another surah."
            action="Back to list"
            onAction={() => safeBack(router, navigation, "/(tabs)/quran")}
          />
        </View>
      </SafeAreaView>
    );
  }

  const translationSource = versesView[0]?.translations[0]?.resourceName?.trim();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={edges}>
      <HeaderBar
        title={surahTitle}
        onBack={() => safeBack(router, navigation, "/(tabs)/quran")}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Text and listening"
            style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
            onPress={() => setAppearanceOpen(true)}
          >
            <Text tone="emerald" style={{ fontWeight: "700", fontSize: 21 }}>Aa</Text>
          </Pressable>
        }
      />
      <View ref={frame} collapsable={false} style={{ flex: 1 }}>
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
          scrollRef.current?.scrollToOffset({ offset: index * (averageItemLength || 260), animated: false });
          if (retryTimer.current == null) {
            attempts.current = 0;
            settled.current = 0;
            retryTimer.current = setTimeout(positionTarget, 90);
          }
        }}
        onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => { userScrolled.current = true; followPlayback.current = false; setFollowPlaybackUi(false); cancelJump(); }}
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingTop: immersive ? 8 : 4,
          paddingBottom: hasActiveMiniStrip ? 160 : 100,
        }}
        showsVerticalScrollIndicator={false}
        viewabilityConfig={viewability}
        onViewableItemsChanged={onViewableItemsChanged}
        ListHeaderComponent={(
          <View style={{ gap: 14, marginBottom: 8 }}>
            {chapterMeta?.nameArabic ? (
              <ArabicText scaled={false} size={28} center>
                {chapterMeta.nameArabic}
              </ArabicText>
            ) : null}
            <Text variant="subheading" center>
              {chapterMeta?.translatedName ?? surahTitle}
            </Text>
            <Text variant="secondary" center>
              {[placeName(chapterMeta?.revelationPlace), `${verseCount} ${verseCount === 1 ? "ayah" : "ayahs"}`, approxJuz != null ? `Juz ${approxJuz}` : ""]
                .filter(Boolean)
                .join(", ")}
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
                onPress={() => setTranslationsOverride(!translationsRevealed)}
              />
            ) : null}
            {initialResumeAyah != null && resumeAyah != null && resumeAyah !== versesView[0]?.verseNumber ? (
              <Button kind="quiet" label={`Return to ayah ${resumeAyah}`} onPress={() => jumpToSaved(true)} />
            ) : null}
            {current?.surahId === chapterId && !followPlaybackUi ? (
              <Button
                kind="quiet"
                label={`Return to ayah ${current.ayah}`}
                onPress={() => {
                  followPlayback.current = true;
                  setFollowPlaybackUi(true);
                  lastScrolledPlaybackAyah.current = null;
                }}
              />
            ) : null}
            {showOfflineRibbon ? (
              <ErrorNote>
                {versesHadError
                  ? "You are offline. This is the copy saved on this phone."
                  : "Checking for updates. This is the copy saved on this phone."}
              </ErrorNote>
            ) : null}
          </View>
        )}
        ListFooterComponent={
          <View style={{ marginTop: 20, marginBottom: 12, gap: 8 }}>
            {chapterId < 114 ? (
              <Button
                kind="quiet"
                label={`Next, ${surahName(chapterId + 1)}`}
                onPress={() => router.push(`/quran/${chapterId + 1}`)}
              />
            ) : (
              <Text variant="secondary" center>You have reached the end of the Quran.</Text>
            )}
          </View>
        }
      />
      </View>
      <Sheet
        open={appearanceOpen}
        title="Text and listening"
        onClose={() => setAppearanceOpen(false)}
        onClosed={() => {
          if (!plusAfterSheet.current) return;
          plusAfterSheet.current = false;
          onRequestOfflineAudioPremium();
        }}
      >
        <Section title="Text size" top={4}>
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
        <Section title="Listen offline" top={22}>
          <Row
            first
            title={downloadBusy ? "Saving the recitation…" : "Save this surah’s recitation"}
            sub={offlineAudioUnlocked ? "Kept on this phone" : "Part of Plus. Listening online stays free."}
            onPress={() => void onDownloadSurahAudio()}
          />
        </Section>
        {hasAnyImlaei ? (
          <Section title="Arabic script" top={22}>
            <Row first kind="switch" title="Show simple Arabic" value={showImlaei} onPress={toggleImlaei} />
          </Section>
        ) : null}
      </Sheet>
      {sharePreview ? (
        <AyahShareSheet
          open
          ayah={sharePreview.ayah}
          surahName={sharePreview.surahName}
          onClose={() => setSharePreview(null)}
          onShareText={() => {
            void Share.share({ message: sharePreview.message })
              .catch(() => Alert.alert("Could not share", "Check your connection and try again."))
              .finally(() => setSharePreview(null));
          }}
        />
      ) : null}
      {selectedVerse ? (
        <AyahReflectionSheet
          chapter={chapterId}
          verse={selectedVerse}
          initialStudy={sheetStudy}
          onReader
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
