import AsyncStorage from "@react-native-async-storage/async-storage";
import { localVerseKey } from "@shared/ayah-note";
import { useMobileSession } from "../../hooks/useMobileSession";
import { useFocusEffect } from "expo-router";
import { isLoaded } from "expo-font";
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
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  FlatList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { Chapter, ChapterVersesResponse, VerseDto } from "../../api/types";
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
import { CalmPulseBlock } from "../skeleton/CalmSkeleton";
import {
  border,
  bronze,
  cardBg,
  emerald,
  fontSerifHeading,
  fontSizes,
  ink,
  muted,
  radii,
  spacing,
  stone,
} from "../../theme";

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
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const headerOpacity = useRef(new Animated.Value(1)).current;

  const [prefs, setPrefs] = useState<QuranPreferenceContract | null>(null);
  const [translationsRevealed, setTranslationsRevealed] = useState(true);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [showImlaei, setShowImlaei] = useState(false);
  const [bookmarkKeys, setBookmarkKeys] = useState<ReadonlySet<string>>(() => new Set());
  const { playVerse, reciterIdEffective } = useQuranPlayback();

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
    scrollRef.current.scrollToIndex({ index, animated: false, viewOffset: spacing.sm });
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

  useEffect(() => () => cancelJump(), [cancelJump]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => jumpToSaved());
    return () => cancelAnimationFrame(frame);
  }, [jumpToSaved]);

  const verseCount = verseCountFull;

  const resetHeaderHide = useCallback(() => {
    headerOpacity.setValue(1);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (!immersive) return;
    hideTimerRef.current = setTimeout(() => {
      Animated.timing(headerOpacity, {
        toValue: 0.2,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }, 2600);
  }, [headerOpacity, immersive]);

  useEffect(() => {
    resetHeaderHide();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [resetHeaderHide]);

  const onScroll = useCallback(
    (_e: NativeSyntheticEvent<NativeScrollEvent>) => {
      resetHeaderHide();
    },
    [resetHeaderHide],
  );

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

  if (!effectivePayload?.verses?.length) {
    if (versesPending) {
      return (
        <SafeAreaView style={styles.safe} edges={immersive ? ["top", "left", "right"] : ["bottom", "left", "right"]}>
          <View style={styles.pad}>
            <Text style={styles.h1}>{chapterMeta?.nameSimple ?? `Surah ${chapterId}`}</Text>
            <CalmPulseBlock height={72} accessibilityLabel="Verses assembling" style={{ marginTop: spacing.xl }} />
            <CalmPulseBlock height={14} style={{ width: "52%", marginTop: spacing.sm }} />
            <Text style={[styles.bodyMuted, { marginTop: spacing.md }]}>Unfolding verses thoughtfully…</Text>
          </View>
        </SafeAreaView>
      );
    }

    const calmOffline = versesHadError && !hadCachedVersesFile;

    return (
      <SafeAreaView style={styles.safe} edges={immersive ? ["top", "left", "right"] : ["bottom", "left", "right"]}>
        <View style={styles.pad}>
          <Text style={styles.h1}>{chapterMeta?.nameSimple ?? `Surah ${chapterId}`}</Text>
          <Text style={styles.bodyMuted}>
            {calmOffline
              ? "This surah isn’t saved on your phone yet — open once when you have calm connection, and we will keep a reverent offline copy nearby."
              : "No verses to show yet."}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => safeBack(router, navigation, "/(tabs)/quran")} style={styles.back}>
            <Text style={styles.backTxt}>Back to list</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (!versesView.length) {
    return (
      <SafeAreaView style={styles.safe} edges={immersive ? ["top", "left", "right"] : ["bottom", "left", "right"]}>
        <View style={styles.pad}>
          <Text style={styles.h1}>{chapterMeta?.nameSimple ?? `Surah ${chapterId}`}</Text>
          <Text style={styles.bodyMuted}>
            Nothing in this reading window overlaps this surah — widen your ayah range or pick another chapter.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => safeBack(router, navigation, "/quran/reading")} style={styles.back}>
            <Text style={styles.backTxt}>Reading hub</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const renderVerse = (v: VerseDto, index: number) => (
    <View key={v.verseKey}>
      <View style={immersive ? styles.verseCardMinimal : styles.verseCard}>
      <Pressable accessibilityRole="button" accessibilityHint="Save this reading position"
        onPress={() => {
          void writeContinueReading({ surahId: chapterId, ayah: v.verseNumber });
          void recordReadingPosition(
            chapterId,
            v.verseNumber,
            estimateJuz(chapterId, v.verseNumber),
          );
          void Animated.spring(headerOpacity, { toValue: 1, useNativeDriver: true }).start();
        }}
        style={({ pressed }) => [
          pressed && { opacity: 0.96 },
        ]}
      >
        <Text style={immersive ? styles.ayahNumDim : styles.ayahNum}>
          {chapterId}:{v.verseNumber}
        </Text>
        <Text
          accessibilityLanguage="ar"
          style={[styles.uth, immersive ? styles.uthImmersive : null, styles.arabicWrap, isLoaded("AmiriQuran") && { fontFamily: "AmiriQuran" }]}
          maxFontSizeMultiplier={immersive ? 1.35 : undefined}
        >
          {v.textUthmani}
        </Text>
        {showImlaei && v.textImlaei ? (
          <Text style={styles.imlaei}>{v.textImlaei}</Text>
        ) : null}
        <View style={{ opacity: translationsRevealed ? 1 : immersive ? 0.22 : 1 }}>
          {v.translations[0]?.text ? (
            <Text
              style={immersive ? styles.transImmersive : styles.trans}
            >
              {v.translations[0].text}
            </Text>
          ) : (
            <Text style={styles.transMuted}>
              Translation follows your server defaults; tune language in Quran settings.
            </Text>
          )}
        </View>
      </Pressable>
        <View style={styles.rowActions}>
          <Pressable accessibilityRole="button"
            style={styles.secondaryAyah}
            onPress={() => setSelectedVerse(v)}
          >
            <Text style={styles.secondaryAyahTxt}>{noted && noted.owner === owner && noted.verses.has(v.verseNumber) ? "View my note" : "Reflect on this"}</Text>
          </Pressable>
          <Pressable accessibilityRole="button"
            style={[
              styles.secondaryAyah,
              bookmarkKeys.has(ayahKey(chapterId, v.verseNumber)) && styles.secondaryAyahOn,
            ]}
            onPress={() =>
              void (async () => {
                const k = ayahKey(chapterId, v.verseNumber);
                if (bookmarkKeys.has(k)) {
                  await removeQuranBookmarkForAyah(chapterId, v.verseNumber);
                  setBookmarkKeys((prev) => {
                    const n = new Set(prev);
                    n.delete(k);
                    return n;
                  });
                  return;
                }
                await addQuranBookmark(chapterId, v.verseNumber);
                setBookmarkKeys((prev) => new Set(prev).add(k));
              })()
            }
          >
            <Text style={styles.secondaryAyahTxt}>
              {bookmarkKeys.has(ayahKey(chapterId, v.verseNumber)) ? "Saved" : "Bookmark"}
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button"
            style={styles.playAyah}
            onPress={() =>
              void playVerse({
                surahId: chapterId,
                ayah: v.verseNumber,
                verseCount,
                reciterId: reciter,
                chapterTitle: chapterMeta?.nameSimple,
              })
            }
          >
            <Text style={styles.playAyahTxt}>Listen</Text>
          </Pressable>
        </View>
      </View>
      {index < versesView.length - 1 && immersive ? <View style={styles.verseSpacer} /> : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={immersive ? ["top", "left", "right"] : ["bottom", "left", "right"]}>
      <FlatList<VerseDto>
        ref={scrollRef}
        data={versesView}
        keyExtractor={verse => verse.verseKey}
        renderItem={({ item, index }) => renderVerse(item, index)}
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
        contentContainerStyle={[
          styles.pad,
          immersive && { paddingTop: spacing.lg, paddingHorizontal: spacing.lg + 4 },
          { paddingBottom: 160 },
        ]}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        ListHeaderComponent={(
          <View style={{ gap: spacing.md }}>
        <Animated.View style={{ opacity: headerOpacity }}>
          <View style={styles.headerRow}>
            <Pressable accessibilityRole="button" onPress={() => safeBack(router, navigation, "/(tabs)/quran")} style={styles.backGhost}>
              <Text style={styles.backGhostTxt}>← Back</Text>
            </Pressable>
            {immersive ? (
              <Pressable accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center" }} onPress={() => setTranslationsRevealed((t) => !t)}>
                <Text style={styles.toggleHint}>{translationsRevealed ? "Calm Arabic" : "Show translation"}</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={immersive ? styles.h1Immersive : styles.h1}>
            {chapterMeta?.nameSimple ?? `Surah ${chapterId}`}
          </Text>
          {chapterMeta?.translatedName ? (
            <Text style={styles.sub}>{chapterMeta.translatedName}</Text>
          ) : null}
          <Text style={immersive ? styles.arImmersive : styles.ar}>{chapterMeta?.nameArabic}</Text>
          {readingModeLabel ? <Text style={styles.modeBadge}>{readingModeLabel}</Text> : null}
          {approxJuz != null ? (
            <Text style={styles.juzHint}>Approx. Juz {approxJuz} — for Ramadan continuity later.</Text>
          ) : null}
          {initialResumeAyah != null && resumeAyah != null && resumeAyah !== versesView[0]?.verseNumber ? (
            <Pressable accessibilityRole="button" style={styles.imlToggle} onPress={() => jumpToSaved(true)}>
              <Text style={styles.imlToggleTxt}>Return to ayah {resumeAyah}</Text>
            </Pressable>
          ) : null}
          {hasAnyImlaei ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Toggle optional Arabic transcription"
              onPress={() => setShowImlaei((x) => !x)}
              style={styles.imlToggle}
            >
              <Text style={styles.imlToggleTxt}>
                {showImlaei ? "Hide simple Arabic transcript" : "Show optional simple Arabic transcript"}
              </Text>
            </Pressable>
          ) : null}
        </Animated.View>

        <View style={styles.toolRow}>
          <Pressable accessibilityRole="button"
            style={[styles.toolBtn, downloadBusy && { opacity: 0.6 }]}
            onPress={() => void onDownloadSurahAudio()}
            disabled={downloadBusy}
          >
            <Text style={styles.toolBtnTxt}>
              {offlineAudioUnlocked
                ? downloadBusy
                  ? "Preparing audio…"
                  : "Save surah audio"
                : "Save surah audio (Plus)"}
            </Text>
          </Pressable>
          <Text style={styles.toolRowHelper}>
            {offlineAudioUnlocked
              ? "Keeps listening ready on this phone when data is steadier — nothing leaves the device unless you share it later."
              : "Offline verse bundles unlock with DeenNotes Plus — listening while online stays open."}
          </Text>
          {wifiOnly ? <Text style={styles.wifiNote}>Wi‑Fi only downloads are on in settings.</Text> : null}
        </View>

          {showOfflineRibbon ? (
            <Text style={styles.offlineRibbon}>
              {versesHadError
                ? "Offline copy from this device — tune language when you are back online."
                : "Updating… meanwhile here is what we kept on this phone."}
            </Text>
          ) : null}
          </View>
        )}
        ListFooterComponent={(
        <Pressable accessibilityRole="button" onPress={() => safeBack(router, navigation, "/(tabs)/quran")} style={styles.back}>
          <Text style={styles.backTxt}>Back to list</Text>
        </Pressable>
        )}
      />
      {selectedVerse ? (
        <AyahReflectionSheet chapter={chapterId} verse={selectedVerse}
          close={() => setSelectedVerse(null)}
          compose={() => {
            const ayah = selectedVerse.verseNumber;
            setSelectedVerse(null);
            router.push({ pathname: "/compose/quran_reflection", params: { surah: String(chapterId), ayah: String(ayah) } });
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: stone },


  pad: { padding: spacing.xl, paddingBottom: 48, gap: spacing.md },
  h1: {
    fontFamily: fontSerifHeading,
    fontSize: 26,
    fontWeight: "600",
    color: ink,
  },
  h1Immersive: {
    fontFamily: fontSerifHeading,
    fontSize: 22,
    fontWeight: "500",
    color: muted,
    letterSpacing: 0.5,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  backGhost: { minHeight: 44, minWidth: 44, paddingVertical: 6 },
  backGhostTxt: { fontSize: fontSizes.sm, color: emerald, fontWeight: "700" },
  toggleHint: { fontSize: fontSizes.xs, color: bronze, fontWeight: "700" },
  sub: { fontSize: fontSizes.sm, color: muted },
  ar: { fontSize: fontSizes.xl, color: ink, textAlign: "right", writingDirection: "rtl" },
  arImmersive: {
    fontSize: fontSizes.md,
    color: muted,
    textAlign: "right",
    writingDirection: "rtl",
    marginBottom: spacing.md,
  },
  juzHint: {
    fontSize: fontSizes.xs,
    color: muted,
    fontStyle: "italic",
    marginTop: -4,
    marginBottom: spacing.sm,
  },
  modeBadge: {
    fontSize: fontSizes.sm,
    fontWeight: "700",
    color: emerald,
    marginBottom: spacing.xs,
  },
  imlToggle: {
    alignSelf: "flex-start",
    paddingVertical: 8, minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "rgba(18,122,99,0.25)",
    marginBottom: spacing.sm,
  },
  imlToggleTxt: { fontSize: fontSizes.xs, color: emerald, fontWeight: "700" },
  toolRow: { gap: spacing.xs, marginBottom: spacing.sm },
  toolRowHelper: { fontSize: fontSizes.xs, color: muted, lineHeight: 18 },
  toolBtn: { minHeight: 44,
    alignSelf: "flex-start",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: border,
    backgroundColor: cardBg,
  },
  toolBtnTxt: { fontWeight: "700", color: ink, fontSize: fontSizes.sm },
  wifiNote: { fontSize: fontSizes.xs, color: muted, lineHeight: 18 },
  offlineRibbon: {
    fontSize: fontSizes.sm,
    color: muted,
    lineHeight: 20,
    marginBottom: spacing.sm,
    fontStyle: "italic",
    paddingHorizontal: spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: emerald,
  },
  verseCard: {
    backgroundColor: cardBg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  verseCardMinimal: {
    paddingVertical: spacing.md,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,0,0,0.06)",
  },
  verseSpacer: { height: spacing.lg },
  ayahNum: { fontSize: fontSizes.xs, fontWeight: "800", color: bronze },
  ayahNumDim: { fontSize: fontSizes.xs, fontWeight: "600", color: muted },
  uth: {
    fontSize: 26,
    color: ink,
    textAlign: "right",
    writingDirection: "rtl",
    lineHeight: 56,
  },
  uthImmersive: {
    fontSize: 30,
    lineHeight: 64,
  },
  arabicWrap: {
    flexShrink: 1,
    width: "100%",
  },
  imlaei: {
    fontSize: 20,
    color: muted,
    lineHeight: 34,
    textAlign: "right",
    writingDirection: "rtl",
  },
  trans: {
    fontSize: fontSizes.md,
    color: ink,
    lineHeight: 24,
    flexShrink: 1,
    width: "100%",
  },
  transImmersive: {
    fontSize: fontSizes.md,
    color: ink,
    lineHeight: 26,
    flexShrink: 1,
    width: "100%",
  },
  transMuted: { fontSize: fontSizes.sm, color: muted, lineHeight: 20 },
  bodyMuted: { fontSize: fontSizes.md, color: muted, lineHeight: 22 },
  rowActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: spacing.sm,
  },
  secondaryAyah: {
    paddingVertical: 8, minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: border,
    backgroundColor: "rgba(0,0,0,0.02)",
  },
  secondaryAyahOn: {
    borderColor: "rgba(18,122,99,0.35)",
    backgroundColor: "rgba(18,122,99,0.06)",
  },
  secondaryAyahTxt: {
    fontSize: fontSizes.xs,
    fontWeight: "700",
    color: ink,
    maxWidth: 120,
  },
  playAyah: {
    paddingVertical: 8, minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: "rgba(18,122,99,0.12)",
    borderWidth: 1,
    borderColor: "rgba(18,122,99,0.25)",
  },
  playAyahTxt: { fontSize: fontSizes.sm, fontWeight: "800", color: emerald },
  back: { minHeight: 44,
    alignSelf: "flex-start",
    marginTop: spacing.lg,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
  },
  backTxt: { fontWeight: "700", color: ink },
});
