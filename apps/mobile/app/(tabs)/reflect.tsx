import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { LibrarySheet, INBOX, kindLabel, type LibraryView } from "../../src/components/library/LibrarySheet";
import { OrganizeNoteSheet } from "../../src/components/library/OrganizeNote";
import { AppScreenHeader } from "../../src/components/navigation/AppScreenHeader";
import { SETTINGS_PROFILE_ROUTE } from "../../src/contracts/nav";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { IconButton } from "../../src/design-system/Button";
import { Segmented, SearchField } from "../../src/design-system/Fields";
import { Icon } from "../../src/design-system/Icon";
import { NoteRow, SwipeRow } from "../../src/design-system/Lists";
import { Row } from "../../src/design-system/Row";
import { Skeleton, StateMessage } from "../../src/design-system/Status";
import { Text } from "../../src/design-system/Text";
import { useLibrary } from "../../src/hooks/useLibrary";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { supabase } from "../../src/lib/supabase";
import { removeWithArrangement } from "../../src/lib/library/meta-storage";
import type { LibraryEntry } from "../../src/lib/library/sources";
import { WHENS } from "../../src/lib/library/when";
import { dayLabel } from "../../src/lib/notes/day-label";
import { filterEntries, type NoteFilter } from "../../src/lib/notes/entries";
import { organize, tagKey } from "../../src/lib/notes/organize";
import { showToast } from "../../src/lib/toast";
import { useTheme } from "../../src/theme/ThemeProvider";

const FILTERS: { id: NoteFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ayah", label: "Ayah" },
  { id: "khutbah", label: "Khutbah" },
  { id: "notes", label: "Notes" },
];

function ReflectScreenInner() {
  const router = useRouter();
  const { c, gutter } = useTheme();
  const { auth, owner, signedIn, cloud, entries, meta, ready, missing, reload } = useLibrary();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const { show, journey } = useLocalSearchParams<{ show?: string; journey?: string }>();
  const wanted = journey ? `journey:${journey}` : show;
  const [asked, setAsked] = useState<string | undefined>(undefined);
  // The filter, order and place in the list stay as they were when coming back from a note.
  const [view, setView] = useState<LibraryView>({ kind: "all", order: "recent" });
  const [organizing, setOrganizing] = useState(false);
  const [filing, setFiling] = useState<LibraryEntry | null>(null);
  if (wanted !== asked) {
    setAsked(wanted);
    if (journey) setView({ kind: "all", order: "oldest", journey });
    else if (show === "ayah" || show === "bookmark" || show === "dua") setView({ kind: show, order: "recent" });
  }

  const folder = meta?.folders.find((row) => row.id === view.folder);
  const folderGone = Boolean(meta && view.folder && view.folder !== INBOX && !folder);
  const shown = useMemo(() => {
    const placed = filterEntries(entries, view.kind, "").filter(
      (row) =>
        (!view.when || row.at >= view.when.from) &&
        (!view.journey || row.journey?.slug === view.journey) &&
        (!view.folder || folderGone || (view.folder === INBOX ? !row.folder : row.folder === view.folder)) &&
        (!view.tag || row.tags.some((tag) => tagKey(tag) === view.tag)),
    );
    return organize(placed, search, view.order);
  }, [entries, folderGone, search, view]);
  const waiting = !ready || (signedIn && cloud.isPending && !entries.length);
  const cloudAway = signedIn && (cloud.isError || (cloud.isPending && cloud.fetchStatus === "paused"));
  const tagName = view.tag ? entries.flatMap((row) => row.tags).find((tag) => tagKey(tag) === view.tag) : undefined;
  const narrowed = [
    view.kind === "dua" || view.kind === "bookmark" ? kindLabel(view.kind) : "",
    view.folder === INBOX ? "Inbox" : folder?.name ?? "",
    tagName ? `#${tagName}` : "",
    view.journey ? entries.find((row) => row.journey?.slug === view.journey)?.journey?.title ?? "A journey" : "",
    WHENS.find((row) => row.id === view.when?.id)?.label ?? "",
  ].filter(Boolean);

  async function onRefresh() {
    setRefreshing(true);
    try {
      await reload();
      if (signedIn) await cloud.refetch();
    } finally {
      setRefreshing(false);
    }
  }

  async function onDelete(entry: LibraryEntry) {
    if (!entry.remove) return;
    try {
      const undo = await removeWithArrangement(owner, entry.id, entry.remove);
      await reload();
      showToast(entry.kind === "bookmark" ? "Bookmark removed" : entry.kind === "dua" ? "Dua deleted" : "Note deleted", () => void undo().then(reload).catch(() => showToast("It could not be put back.")));
    } catch {
      showToast("That was not deleted. Please try again.");
    }
  }

  const header = (
    <View style={{ paddingHorizontal: gutter, paddingBottom: 6 }}>
      <Text variant="secondary" style={{ marginBottom: 14 }}>
        {signedIn ? "Your thoughts, in one place. Always yours to read." : "Kept on this phone. Always yours to read."}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginRight: -10 }}>
        <View style={{ flex: 1 }}>
          <SearchField label="Search notes" placeholder="Words, 18:10 or #patience" value={search} onChangeText={setSearch} />
        </View>
        <IconButton icon="list" label="Organize" disabled={!ready} onPress={() => setOrganizing(true)} />
      </View>
      <View style={{ height: 12 }} />
      <Segmented label="Kind of note" value={view.kind} onChange={(kind) => setView({ ...view, kind })} options={FILTERS} />
      {narrowed.length ? (
        <Row first title={narrowed.join(", ")} sub="Show everything again" trailing={<Icon name="close" size={18} color={c.muted} />} onPress={() => setView({ kind: "all", order: view.order })} />
      ) : null}
      {cloudAway ? (
        <Text variant="small" style={{ marginTop: 10 }}>
          Your account’s reflections could not be reached, so they may be missing here and from search. Notes on this phone are all here.
        </Text>
      ) : null}
      {missing ? (
        <Text variant="small" style={{ marginTop: 10 }}>
          Some of what is on this phone could not be read just now. Nothing was changed. Pull down to try again.
        </Text>
      ) : null}
    </View>
  );

  const footer = (
    <View style={{ paddingHorizontal: gutter, borderTopWidth: shown.length ? 1 : 0, borderTopColor: c.line }}>
      <Row first title="Guided journeys" sub="One ayah and one reflection at a time" leading={<Icon name="mark" color={c.goldText} />} onPress={() => router.push("/events")} />
      <Row title="Gratitude journal" sub="One small question, any day of the year" leading={<Icon name="pen" color={c.goldText} />} onPress={() => router.push("/gratitude")} />
      <Row title="Your week" sub="Where you read and what you kept" leading={<Icon name="book" color={c.goldText} />} onPress={() => router.push("/weekly-recap")} />
      <Row title="Khutbah Studio" sub="Record, mark and listen back" leading={<Icon name="mic" color={c.goldText} />} onPress={() => router.push("/recordings")} />
      {signedIn ? (
        <Row title="Shape a reflection with AI" sub="Start with a few words of yours" leading={<Icon name="scroll" color={c.goldText} />} onPress={() => router.push("/compose/paste_notes")} />
      ) : null}
      {auth.ready && !signedIn && supabase ? (
        <Row title="Create a free account" sub="Includes five AI reflections, saved for you" leading={<Icon name="person" color={c.goldText} />} onPress={() => router.push("/login?mode=create")} />
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right"]}>
      <AppScreenHeader leading={<Text variant="title">Reflections</Text>} onSettings={() => router.push(SETTINGS_PROFILE_ROUTE)} />
      <FlatList
        style={{ flex: 1 }}
        data={waiting ? [] : shown}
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
            <StateMessage title={folder && !search ? "Nothing in this folder yet" : "Nothing matches"} body={folder && !search ? "Open a note and choose Organize to file it here." : "Try another word or filter."} />
          ) : (
            <StateMessage title="Your first thought goes here" body="Reflect on an ayah, or just write." />
          )
        }
        renderItem={({ item, index }) => {
          const row = (
            <NoteRow
              first={index === 0}
              reference={item.heading}
              when={item.at ? dayLabel(item.at) : ""}
              body={item.body}
              detail={[item.pinned ? "At the top" : "", item.folderName ?? "", ...item.tags.map((tag) => `#${tag}`)].filter(Boolean).join(", ")}
              onPress={() => router.push(item.href)}
              onOrganize={() => setFiling(item)}
            />
          );
          return item.remove ? (
            <SwipeRow label={item.heading} onDelete={() => void onDelete(item)}>
              {row}
            </SwipeRow>
          ) : (
            row
          );
        }}
      />
      {meta ? <LibrarySheet open={organizing} onClose={() => setOrganizing(false)} owner={owner} meta={meta} entries={entries} view={view} onView={setView} /> : null}
      {meta && filing ? <OrganizeNoteSheet key={filing.id} open target={{ ...filing, verses: (cloudVerses(filing, meta.items[filing.id]?.verses)) }} owner={owner} meta={meta} onClose={() => setFiling(null)} /> : null}
    </SafeAreaView>
  );
}

/** The ayahs a row had before the person linked any, so only their own links can be removed. */
function cloudVerses(entry: LibraryEntry, linked: readonly string[] = []) {
  return entry.verses.filter((key) => !linked.includes(key));
}

export default function ReflectScreen() {
  const auth = useMobileSession();
  return (
    <ScreenErrorBoundary scope="reflect-tab">
      {/* A new person gets a new page: no search, filter or row carries over from the last account. */}
      <ReflectScreenInner key={auth.ready ? auth.session?.user.id ?? "guest" : "waiting"} />
    </ScreenErrorBoundary>
  );
}
