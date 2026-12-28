import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useDeenNotesList } from "../../src/api/hooks/useDeenNotes";
import { AppScreenHeader } from "../../src/components/navigation/AppScreenHeader";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { QuickSettingsSheet } from "../../src/components/settings/QuickSettingsSheet";
import { labelForNoteType } from "../../src/contracts/note-types";
import { Segmented, SearchField } from "../../src/design-system/Fields";
import { Icon } from "../../src/design-system/Icon";
import { NoteRow, SwipeRow } from "../../src/design-system/Lists";
import { Row } from "../../src/design-system/Row";
import { Skeleton, StateMessage } from "../../src/design-system/Status";
import { Text } from "../../src/design-system/Text";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { usePremium } from "../../src/hooks/usePremium";
import { usePremiumFeatureFlags } from "../../src/hooks/usePremiumFeatureFlags";
import { formatDurationShort } from "../../src/lib/khutbah-compose";
import { listKhutbahRecordings } from "../../src/lib/khutbah-recordings-storage";
import { deleteAyahNote, listAyahNotes } from "../../src/lib/notes/ayah-notes";
import { dayLabel } from "../../src/lib/notes/day-label";
import { filterEntries, type NoteEntry, type NoteFilter } from "../../src/lib/notes/entries";
import { ayahReference } from "../../src/lib/quran/surah-names";
import { appendLocalReflection, localNoteText, readReflectionLibrary, removeLocalReflection } from "../../src/lib/reflection-library";
import { showToast } from "../../src/lib/toast";
import { useTheme } from "../../src/theme/ThemeProvider";

const FILTERS: { id: NoteFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ayah", label: "Ayah" },
  { id: "khutbah", label: "Khutbah" },
  { id: "notes", label: "Notes" },
];

function kindOf(noteType: string | null): NoteEntry["kind"] {
  if (noteType === "quran_reflection") return "ayah";
  if (noteType === "khutbah" || noteType === "lecture") return "khutbah";
  return "notes";
}

function ReflectScreenInner() {
  const router = useRouter();
  const auth = useMobileSession();
  const { c, gutter } = useTheme();
  const { isHydrated, openPaywall, purchasesAvailable } = usePremium();
  const { canUseReflectionMemory } = usePremiumFeatureFlags();
  const owner = auth.session?.user.id ?? null;
  const signedIn = Boolean(auth.ready && auth.accessToken);
  const cloud = useDeenNotesList(signedIn && canUseReflectionMemory);

  const [local, setLocal] = useState<NoteEntry[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<NoteFilter>("all");

  const reload = useCallback(async () => {
    if (!auth.ready) return;
    const [ayahs, notes, recordings] = await Promise.all([
      listAyahNotes(owner).catch(() => []),
      readReflectionLibrary(),
      listKhutbahRecordings(owner).catch(() => []),
    ]);
    setLocal([
      ...ayahs.map<NoteEntry>((row) => ({
        id: `ayah-${row.chapter}-${row.verse}`,
        kind: "ayah",
        heading: ayahReference(row.chapter, row.verse),
        body: row.body,
        at: row.updatedAt,
        href: `/notes/ayah-${row.chapter}-${row.verse}`,
        remove: () => deleteAyahNote(owner, row.chapter, row.verse),
      })),
      ...notes.map<NoteEntry>((row) => ({
        id: row.id,
        kind: kindOf(row.note_type),
        heading: row.title && row.title !== "Personal note" ? row.title : labelForNoteType(row.note_type ?? "plain"),
        body: localNoteText(row) || row.title,
        at: Date.parse(row.created_at),
        href: `/notes/${row.id}`,
        remove: async () => {
          await removeLocalReflection(row.id);
          return async () => {
            await appendLocalReflection(row);
          };
        },
      })),
      ...recordings.map<NoteEntry>((row) => {
        const markers = row.markersMs?.length ?? 0;
        const named = Object.values(row.markerNotes ?? {}).filter(Boolean);
        return {
          id: row.id,
          kind: "khutbah",
          heading: row.title?.trim() || "Untitled recording",
          body: row.note?.trim() || named.join(", ") || [formatDurationShort(row.durationMillis), markers ? `${markers} ${markers === 1 ? "marker" : "markers"}` : ""].filter(Boolean).join(", "),
          at: Date.parse(row.createdAt),
          href: `/recordings/${row.id}`,
        };
      }),
    ]);
  }, [auth.ready, owner]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const entries = useMemo(() => {
    const online = (canUseReflectionMemory ? cloud.data ?? [] : []).map<NoteEntry>((row) => ({
      id: row.id,
      kind: kindOf(row.note_type),
      heading: row.title,
      body: (row.main_reminder?.trim() || row.short_summary?.trim() || row.title) ?? "",
      at: Date.parse(row.created_at),
      href: `/notes/${row.id}`,
    }));
    const seen = new Set(online.map((row) => row.id));
    return [...online, ...(local ?? []).filter((row) => !seen.has(row.id))].sort((a, b) => b.at - a.at);
  }, [canUseReflectionMemory, cloud.data, local]);

  const shown = useMemo(() => filterEntries(entries, filter, search), [entries, filter, search]);
  const waiting = local === null || (signedIn && canUseReflectionMemory && cloud.isPending && !entries.length);

  async function onRefresh() {
    setRefreshing(true);
    try {
      await reload();
      if (signedIn && canUseReflectionMemory) await cloud.refetch();
    } finally {
      setRefreshing(false);
    }
  }

  async function onDelete(entry: NoteEntry) {
    if (!entry.remove) return;
    try {
      const undo = await entry.remove();
      await reload();
      showToast("Note deleted", () => void undo().then(reload));
    } catch {
      showToast("The note was not deleted. Please try again.");
    }
  }

  const header = (
    <View style={{ paddingHorizontal: gutter, paddingBottom: 6 }}>
      <Text variant="secondary" style={{ marginBottom: 14 }}>
        {signedIn && canUseReflectionMemory ? "Your thoughts, in one place. Always yours to read." : "Kept on this phone. Always yours to read."}
      </Text>
      <SearchField label="Search notes" placeholder="Search your words" value={search} onChangeText={setSearch} />
      <View style={{ height: 12 }} />
      <Segmented label="Kind of note" value={filter} onChange={setFilter} options={FILTERS} />
      {signedIn && cloud.isError ? (
        <Text variant="small" style={{ marginTop: 10 }}>
          Your account’s reflections could not be reached. Notes on this phone are all here.
        </Text>
      ) : null}
    </View>
  );

  const footer = (
    <View style={{ paddingHorizontal: gutter, borderTopWidth: shown.length ? 1 : 0, borderTopColor: c.line }}>
      <Row first title="Khutbah Studio" sub="Record, mark and listen back" leading={<Icon name="mic" color={c.goldText} />} onPress={() => router.push("/recordings")} />
      {signedIn && purchasesAvailable && isHydrated && !canUseReflectionMemory ? (
        <Row title="See your account’s reflections here" sub="Part of Plus" onPress={() => openPaywall("reflect_cloud_sync")} />
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right"]}>
      <AppScreenHeader leading={<Text variant="title">Reflections</Text>} onSettings={() => setQuickOpen(true)} />
      <QuickSettingsSheet context="reflect" open={quickOpen} onClose={() => setQuickOpen(false)} />
      <FlatList
        style={{ flex: 1 }}
        data={shown}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={c.emerald} />}
        contentContainerStyle={{ paddingBottom: 48 }}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={
          waiting ? (
            <View accessible accessibilityRole="progressbar" accessibilityLabel="Opening your notes" style={{ paddingHorizontal: gutter, gap: 14, paddingVertical: 20 }}>
              <Skeleton height={16} width="45%" />
              <Skeleton height={22} />
              <Skeleton height={16} width="45%" />
              <Skeleton height={22} />
            </View>
          ) : entries.length ? (
            <StateMessage title="Nothing matches" body="Try another word or filter." />
          ) : (
            <StateMessage title="Your first thought goes here" body="Reflect on an ayah, or just write." />
          )
        }
        renderItem={({ item, index }) => {
          const row = <NoteRow first={index === 0} reference={item.heading} when={dayLabel(item.at)} body={item.body} onPress={() => router.push(item.href)} />;
          return item.remove ? (
            <SwipeRow label={item.heading} onDelete={() => void onDelete(item)}>
              {row}
            </SwipeRow>
          ) : (
            row
          );
        }}
      />
    </SafeAreaView>
  );
}

export default function ReflectScreen() {
  return (
    <ScreenErrorBoundary scope="reflect-tab">
      <ReflectScreenInner />
    </ScreenErrorBoundary>
  );
}
