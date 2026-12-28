import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useDeenNotesList } from "../../src/api/hooks/useDeenNotes";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { SkeletonReflectList } from "../../src/components/skeleton/CalmSkeleton";
import { IconButton } from "../../src/design-system/Button";
import { Segmented, SearchField } from "../../src/design-system/Fields";
import { NoteRow, SwipeRow } from "../../src/design-system/Lists";
import { Mark } from "../../src/design-system/Mark";
import { Text } from "../../src/design-system/Text";
import { labelForNoteType } from "../../src/contracts/note-types";
import { SETTINGS_PROFILE_ROUTE } from "../../src/contracts/nav";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { usePremium } from "../../src/hooks/usePremium";
import { usePremiumFeatureFlags } from "../../src/hooks/usePremiumFeatureFlags";
import {
  readReflectionLibrary,
  removeLocalReflection,
  type ReflectionLibraryItem,
} from "../../src/lib/reflection-library";
import { useTheme } from "../../src/theme/ThemeProvider";
import { emerald, spacing } from "../../src/theme";

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function mapCloudToLibrary(
  rows: {
    id: string;
    title: string;
    note_type: string;
    created_at: string;
    short_summary?: string | null;
    main_reminder?: string | null;
  }[],
): ReflectionLibraryItem[] {
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    short_summary: row.short_summary && row.short_summary.trim() ? row.short_summary : null,
    main_reminder: row.main_reminder && row.main_reminder.trim() ? row.main_reminder : null,
    note_type: row.note_type ?? null,
    created_at: row.created_at,
    source: "supabase" as const,
  }));
}

function ReflectScreenInner() {
  const router = useRouter();
  const auth = useMobileSession();
  const { isHydrated, openPaywall, purchasesAvailable, assertPremiumOrPaywall } = usePremium();
  const { canUseReflectionMemory } = usePremiumFeatureFlags();
  const hasSignedIn = Boolean(auth.ready && auth.accessToken);
  const cloudLibraryUnlocked = canUseReflectionMemory;

  const listQuery = useDeenNotesList(hasSignedIn && cloudLibraryUnlocked);
  const [localRows, setLocalRows] = useState<ReflectionLibraryItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const reloadLocal = useCallback(() => {
    void readReflectionLibrary().then(setLocalRows);
  }, []);

  useFocusEffect(
    useCallback(() => {
      reloadLocal();
    }, [reloadLocal]),
  );

  const cloudRows = useMemo(() => {
    if (!listQuery.data) return [];
    return mapCloudToLibrary(listQuery.data);
  }, [listQuery.data]);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "ayah" | "khutbah" | "notes">("all");

  const merged = useMemo((): ReflectionLibraryItem[] => {
    if (!hasSignedIn) return localRows;
    if (cloudLibraryUnlocked && !listQuery.isError && listQuery.data !== undefined) {
      const cloudIds = new Set(cloudRows.map((r) => r.id));
      const localsOnly = localRows.filter((r) => !cloudIds.has(r.id));
      return [...cloudRows, ...localsOnly].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    }
    return localRows;
  }, [hasSignedIn, cloudLibraryUnlocked, listQuery.isError, listQuery.data, cloudRows, localRows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return merged.filter((item) => {
      if (filter === "ayah" && item.note_type !== "quran_reflection") return false;
      if (filter === "khutbah" && item.note_type !== "khutbah") return false;
      if (filter === "notes" && item.note_type !== "plain" && item.note_type !== "personal_reminder") {
        return false;
      }
      if (!q) return true;
      const hay = `${item.title} ${item.short_summary ?? ""} ${item.main_reminder ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [filter, merged, search]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      reloadLocal();
      if (hasSignedIn && cloudLibraryUnlocked) await listQuery.refetch();
    } finally {
      setRefreshing(false);
    }
  }, [hasSignedIn, cloudLibraryUnlocked, listQuery, reloadLocal]);

  const showInitialCloudLoad =
    hasSignedIn &&
    cloudLibraryUnlocked &&
    listQuery.isPending &&
    localRows.length === 0 &&
    !listQuery.isError;

  function onRecordKhutbah() {
    if (!isHydrated) return;
    if (!assertPremiumOrPaywall("khutbah_recording")) return;
    router.push("/recording/session");
  }

  const showPlusLibraryBanner =
    hasSignedIn && purchasesAvailable && isHydrated && !canUseReflectionMemory;

  const { c, gutter } = useTheme();

  function referenceLabel(item: ReflectionLibraryItem): string {
    return item.note_type ? labelForNoteType(item.note_type) : "Reflection";
  }

  function bodyPreview(item: ReflectionLibraryItem): string {
    return (item.main_reminder ?? item.short_summary ?? item.title).trim();
  }

  const onDeleteLocal = useCallback(
    (item: ReflectionLibraryItem) => {
      Alert.alert("Delete this note?", "This removes it from this device only.", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => void removeLocalReflection(item.id).then(reloadLocal),
        },
      ]);
    },
    [reloadLocal],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right"]}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          paddingHorizontal: gutter,
          paddingTop: 8,
        }}
      >
        <Mark height={34} />
        <IconButton icon="gear" label="Settings" onPress={() => router.push(SETTINGS_PROFILE_ROUTE)} />
      </View>
      <View style={{ paddingHorizontal: gutter, paddingTop: 12, gap: 6 }}>
        <Text variant="title">Reflect</Text>
        <Text variant="secondary">
          {hasSignedIn && cloudLibraryUnlocked
            ? "Search everything you have saved."
            : "Notes stay on this device until you sign in with Plus sync."}
        </Text>
      </View>

      <View style={{ paddingHorizontal: gutter, gap: spacing.sm, marginTop: spacing.md }}>
        <SearchField
          label="Search reflections"
          placeholder="Title or words you remember"
          value={search}
          onChangeText={setSearch}
        />
        <Segmented
          label="Reflection filters"
          value={filter}
          onChange={setFilter}
          options={[
            { id: "all", label: "All" },
            { id: "ayah", label: "Ayah" },
            { id: "khutbah", label: "Khutbah" },
            { id: "notes", label: "Notes" },
          ]}
        />
      </View>

      {showPlusLibraryBanner ? (
        <Pressable
          onPress={() => openPaywall("reflect_cloud_sync")}
          style={{ marginHorizontal: gutter, marginTop: spacing.sm, padding: 14, borderRadius: 12, backgroundColor: c.mint }}
          accessibilityRole="button"
        >
          <Text variant="rowTitle">Sync your full library with Plus</Text>
          <Text variant="small">Tap to see what is included — no pressure.</Text>
        </Pressable>
      ) : null}

      <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: gutter, marginTop: spacing.md }}>
        <Pressable
          onPress={() => router.push("/new-sheet")}
          accessibilityRole="button"
          style={{ flex: 1, backgroundColor: c.emerald, borderRadius: 12, minHeight: 48, justifyContent: "center", alignItems: "center" }}
        >
          <Text style={{ color: "#fff", fontWeight: "700" }}>New</Text>
        </Pressable>
        <Pressable
          onPress={onRecordKhutbah}
          accessibilityRole="button"
          style={{ flex: 1, borderWidth: 1, borderColor: c.line, borderRadius: 12, minHeight: 48, justifyContent: "center", alignItems: "center" }}
        >
          <Text variant="rowTitle">Record khutbah</Text>
        </Pressable>
      </View>

      {showInitialCloudLoad ? (
        <View style={{ flex: 1, paddingHorizontal: gutter, paddingTop: spacing.md }} accessibilityRole="progressbar">
          <SkeletonReflectList />
          <Text variant="secondary" style={{ marginTop: spacing.sm }}>
            Gathering reflections…
          </Text>
        </View>
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={filtered}
          keyExtractor={(item) => item.id}
          accessibilityLabel="Reflection list"
          refreshControl={
            <RefreshControl
              refreshing={refreshing || (hasSignedIn && cloudLibraryUnlocked && listQuery.isFetching)}
              onRefresh={() => void onRefresh()}
              tintColor={emerald}
            />
          }
          contentContainerStyle={{ paddingBottom: 48, paddingTop: spacing.sm }}
          ListEmptyComponent={
            <View style={{ paddingHorizontal: gutter, paddingTop: spacing.xl, gap: 10 }}>
              <Text variant="heading">Nothing here yet</Text>
              <Text variant="secondary">Write a note, reflect on an ayah, or record a khutbah when you are ready.</Text>
              <Pressable
                onPress={() => router.push("/new-sheet")}
                accessibilityRole="button"
                style={{ alignSelf: "flex-start", marginTop: 8 }}
              >
                <Text tone="emerald" style={{ fontWeight: "600" }}>
                  Start something new
                </Text>
              </Pressable>
            </View>
          }
          renderItem={({ item, index }) => {
            const row = (
              <NoteRow
                first={index === 0}
                reference={referenceLabel(item)}
                when={formatDate(item.created_at)}
                body={bodyPreview(item)}
                onPress={() => router.push(`/notes/${item.id}`)}
              />
            );
            if (item.source === "local") {
              return (
                <SwipeRow label={item.title} onDelete={() => onDeleteLocal(item)}>
                  {row}
                </SwipeRow>
              );
            }
            return row;
          }}
        />
      )}

      {hasSignedIn && listQuery.isError ? (
        <Text variant="small" style={{ paddingHorizontal: gutter, paddingVertical: 8 }}>
          Cloud sync paused — showing on-device notes. Pull to retry.
        </Text>
      ) : null}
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
