import { checkedVerseKey } from "@shared/chapter-verse-counts";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { Chapter } from "../../api/types";
import { IconButton } from "../../design-system/Button";
import { Segmented, SearchField } from "../../design-system/Fields";
import { AppScreenHeader } from "../../components/navigation/AppScreenHeader";
import { SETTINGS_PROFILE_ROUTE } from "../../contracts/nav";
import { SwipeRow } from "../../design-system/Lists";
import { Row } from "../../design-system/Row";
import { RibbonTick, StateMessage } from "../../design-system/Status";
import { ayahReference } from "../../lib/quran/surah-names";
import { Text } from "../../design-system/Text";
import { useTheme } from "../../theme/ThemeProvider";
import { getJuzFirstAyah } from "../../lib/quran/juz-meta";
import { useQuranPlayback } from "../../context/QuranPlaybackContext";
import { Icon } from "../../design-system/Icon";
import type { ContinueReadingState } from "../../lib/quran-continue-reading";
import { showToast } from "../../lib/toast";
import { sortBookmarks, type BookmarkOrder } from "../../lib/quran/bookmark-order";
import { useMobileSession } from "../../hooks/useMobileSession";
import { removeWithArrangement } from "../../lib/library/meta-storage";
import { bookmarkId, removeBookmark } from "../../lib/library/sources";
import type { QuranBookmarkV1 } from "../../types/quran-reading";
import { readStoredSegment, writeStoredSegment } from "../../lib/tab-segment-storage";

type LibSegment = "surah" | "juz" | "marks";

type Props = {
  chapters: Chapter[];
  continueReading: ContinueReadingState | null;
  bookmarks: QuranBookmarkV1[];
  /** Called after a bookmark is removed or put back. */
  onBookmarksChanged: () => void;
  loading: boolean;
  listBottomPad: number;
};

function matchAyahQuery(q: string): { surah: number; ayah: number } | null {
  const m = q.trim().match(/^(\d{1,3})\s*[: ]\s*(\d{1,3})$/);
  if (!m) return null;
  const surah = Number(m[1]);
  const ayah = Number(m[2]);
  return checkedVerseKey(surah, ayah) ? { surah, ayah } : null;
}

export function QuranLibraryScreen({
  chapters,
  continueReading,
  bookmarks,
  onBookmarksChanged,
  loading,
  listBottomPad,
}: Props) {
  const router = useRouter();
  const { c, gutter } = useTheme();
  const [segment, setSegment] = useState<LibSegment>("surah");
  useEffect(() => {
    void readStoredSegment("quran", ["surah", "juz", "marks"] as const, "surah").then(setSegment);
  }, []);
  const [query, setQuery] = useState("");

  const { current, busy, lastRecitationHint: heard, reloadLastRecitation, playVerse } = useQuranPlayback();
  useFocusEffect(
    useCallback(() => {
      void reloadLastRecitation();
    }, [reloadLastRecitation]),
  );
  const heardChapter = heard && !current ? chapters.find((row) => row.id === heard.surahId) : undefined;

  const owner = useMobileSession().session?.user.id ?? null;
  const [markOrder, setMarkOrder] = useState<BookmarkOrder>("newest");
  useEffect(() => {
    void readStoredSegment("quran-bookmarks", ["newest", "quran"] as const, "newest").then(setMarkOrder);
  }, []);
  const marks = useMemo(() => sortBookmarks(bookmarks, markOrder), [bookmarks, markOrder]);

  async function removeMark(row: QuranBookmarkV1) {
    try {
      // Its folder and topics go with it, and Undo brings all of it back.
      const undo = await removeWithArrangement(owner, bookmarkId(row), () => removeBookmark(row));
      onBookmarksChanged();
      showToast("Bookmark removed", () => void undo().then(onBookmarksChanged).catch(() => showToast("It could not be put back.")));
    } catch {
      showToast("That was not removed. Please try again.");
    }
  }

  const ayahJump = matchAyahQuery(query);
  const filteredSurahs = useMemo(() => {
    const s = query.trim().toLowerCase();
    if (!s || ayahJump) return chapters;
    return chapters.filter(
      (c) =>
        c.nameSimple.toLowerCase().includes(s) ||
        c.nameArabic.includes(query) ||
        (c.translatedName && c.translatedName.toLowerCase().includes(s)) ||
        String(c.id) === s,
    );
  }, [ayahJump, chapters, query]);

  const juzRows = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const j = i + 1;
        const st = getJuzFirstAyah(j);
        return { j, st };
      }),
    [],
  );

  const renderSurah = useCallback(
    ({ item, index }: { item: Chapter; index: number }) => (
      <Row
        first={index === 0}
        title={item.nameSimple}
        sub={`${item.translatedName ?? item.revelationPlace}, ${item.versesCount} ${item.versesCount === 1 ? "ayah" : "ayahs"}`}
        leading={
          <Text variant="secondary" tone="goldText" style={{ width: 30, textAlign: "center", fontSize: 19 }}>
            {item.id}
          </Text>
        }
        onPress={() => router.push(`/quran/${item.id}?mode=continueReading`)}
        trailing={
          <Text
            accessibilityLanguage="ar"
            style={{ fontSize: 22, lineHeight: 32, color: c.emerald, writingDirection: "rtl", textAlign: "right" }}
          >
            {item.nameArabic}
          </Text>
        }
      />
    ),
    [c.emerald, router],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right"]}>
      <AppScreenHeader leading={<Text variant="title">Quran</Text>} onSettings={() => router.push(SETTINGS_PROFILE_ROUTE)} />
      <View style={{ paddingHorizontal: gutter, paddingTop: 8, gap: 10 }}>

        {continueReading ? (
          <Row
            first
            title={`Continue ${ayahReference(continueReading.surahId, continueReading.ayah)}`}
            leading={<RibbonTick done />}
            onPress={() =>
              router.push(
                `/quran/${continueReading.surahId}?ayahStart=${continueReading.ayah}&mode=continueReading`,
              )
            }
          />
        ) : null}

        {heard && heardChapter && heard.ayah <= heardChapter.versesCount ? (
          <Row
            first={!continueReading}
            title={`Listen on from ${ayahReference(heard.surahId, heard.ayah)}`}
            leading={<Icon name="play" color={c.goldText} />}
            disabled={busy}
            onPress={() =>
              void playVerse({ surahId: heard.surahId, ayah: heard.ayah, verseCount: heardChapter.versesCount, chapterTitle: heardChapter.nameSimple, resumeFromStorage: true })
            }
          />
        ) : null}

        <SearchField
          label="Search the Quran"
          placeholder="Surah, number or 18:10"
          value={query}
          onChangeText={setQuery}
        />

        <Segmented
          label="Library section"
          value={segment}
          onChange={(next) => {
            setSegment(next);
            void writeStoredSegment("quran", next);
          }}
          options={[
            { id: "surah", label: "Surahs" },
            { id: "juz", label: "Juz" },
            { id: "marks", label: "Bookmarks" },
          ]}
        />
      </View>

      {ayahJump ? (
        <View style={{ paddingHorizontal: gutter, paddingTop: 8 }}>
          <Row
            first
            title={ayahReference(ayahJump.surah, ayahJump.ayah)}
            sub="Go to this ayah"
            onPress={() =>
              router.push(
                `/quran/${ayahJump.surah}?ayahStart=${ayahJump.ayah}&mode=continueReading`,
              )
            }
          />
        </View>
      ) : null}

      {segment === "surah" && !ayahJump ? (
        <FlatList
          data={filteredSurahs}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderSurah}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: listBottomPad }}
          ListEmptyComponent={
            loading ? (
              <Text variant="secondary" style={{ paddingVertical: 20 }}>
                Opening the Quran…
              </Text>
            ) : (
              <Text variant="secondary" style={{ paddingVertical: 20 }}>
                Nothing by that name. Try a surah number, or an ayah such as 18:10.
              </Text>
            )
          }
        />
      ) : null}

      {segment === "juz" && !ayahJump ? (
        <FlatList
          data={juzRows}
          keyExtractor={(item) => String(item.j)}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: listBottomPad }}
          renderItem={({ item, index }) => {
            const st = item.st;
            if (!st) return null;
            return (
              <Row
                first={index === 0}
                title={`Juz ${item.j}`}
                sub={`Begins at ${ayahReference(st.surah, st.ayah)}`}
                onPress={() =>
                  router.push(
                    `/quran/${st.surah}?ayahStart=${st.ayah}&mode=continueReading`,
                  )
                }
              />
            );
          }}
        />
      ) : null}

      {segment === "marks" && !ayahJump ? (
        <FlatList
          data={marks}
          ListHeaderComponent={
            bookmarks.length > 1 ? (
              <View style={{ paddingTop: 12, paddingBottom: 6 }}>
                <Segmented<BookmarkOrder>
                  label="Order of bookmarks"
                  value={markOrder}
                  onChange={(next) => {
                    setMarkOrder(next);
                    void writeStoredSegment("quran-bookmarks", next).catch(() => {});
                  }}
                  options={[{ id: "newest", label: "Newest" }, { id: "quran", label: "Quran order" }]}
                />
              </View>
            ) : undefined
          }
          keyExtractor={(item) => `${item.surahId}:${item.ayah}`}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: listBottomPad }}
          ListFooterComponent={
            bookmarks.length ? <Row title="Organize bookmarks" sub="Folders and topics, in Reflections" onPress={() => router.push("/(tabs)/reflect?show=bookmark")} /> : undefined
          }
          ListEmptyComponent={
            <StateMessage title="No bookmarks yet" body="Tap any ayah while reading, then Bookmark." />
          }
          renderItem={({ item, index }) => {
            const reference = ayahReference(item.surahId, item.ayah);
            return (
              <SwipeRow label={reference} onDelete={() => void removeMark(item)}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={{ flex: 1 }}>
                    <Row
                      first={index === 0}
                      title={reference}
                      sub={chapters.find((row) => row.id === item.surahId)?.translatedName ?? undefined}
                      leading={<RibbonTick done />}
                      trailing={null}
                      onPress={() => router.push(`/quran/${item.surahId}?ayahStart=${item.ayah}&mode=continueReading`)}
                    />
                  </View>
                  <IconButton icon="bin" iconSize={20} color={c.muted} label={`Remove bookmark ${reference}`} onPress={() => void removeMark(item)} />
                </View>
              </SwipeRow>
            );
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}