import { useMobileSession } from "../../src/hooks/useMobileSession";
import { matchesRecording } from "@shared/khutbah-session";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Alert, FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { KhutbahRecordingMeta } from "../../src/contracts/khutbah-recording";
import { formatDurationShort } from "../../src/lib/khutbah-compose";
import { listKhutbahRecordings, recoverLinkedRecordings } from "../../src/lib/khutbah-recordings-storage";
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
} from "../../src/theme";

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function KhutbahRecordingsScreen() {
  const auth = useMobileSession();
  if (!auth.ready) return null;
  const owner = auth.session?.user.id ?? null;
  return <ScopedScreen key={owner ?? "guest"} owner={owner}/>;
}

function ScopedScreen({ owner }: { owner: string | null }) {
  const router = useRouter();
  const [rows, setRows] = useState<KhutbahRecordingMeta[]>([]);
  const [recovering, setRecovering] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setRows(await listKhutbahRecordings(owner)); }
    catch { setRows([]); Alert.alert("Recordings unavailable", "Please reopen your library."); }
  }, [owner]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const [query, setQuery] = useState("");
  const data = useMemo(() => rows.filter(row => matchesRecording(row, query)), [rows, query]);

  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      {rows.length ? <TextInput accessibilityLabel="Search titles and timestamp notes"
        value={query} onChangeText={setQuery} clearButtonMode="while-editing"
        placeholder="Search titles and timestamp notes" placeholderTextColor={muted}
        style={{ borderColor: border, borderWidth: 1, marginHorizontal: spacing.lg, marginTop: spacing.md,
          backgroundColor: cardBg, color: ink, borderRadius: radii.md, padding: spacing.md }} /> : null}
      <FlatList
        keyboardShouldPersistTaps="handled"
        data={data}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load().finally(() => setRefreshing(false));
            }}
            tintColor={emerald}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Recordings</Text>
            <Text style={styles.sub}>{owner ? "This account on this device. Only older recordings linked to your verified reflections can be recovered here." : "Anyone using guest mode on this device can access guest recordings."}</Text>
            {owner && <Pressable accessibilityRole="button" disabled={recovering} style={{paddingVertical:14}}
              onPress={() => Alert.alert("Recover older recordings?", "Check linked reflection IDs online. Audio stays here. Recovered recordings will belong to this account and can be deleted from its library.", [
                {text:"Cancel",style:"cancel"}, {text:"Recover",onPress:async () => {
                  setRecovering(true);
                  try {
                    const count = await recoverLinkedRecordings(owner);
                    await load();
                    Alert.alert("Recovery complete", "Recordings added: " + count);
                  } catch { Alert.alert("Recovery incomplete", "Check your connection and retry."); }
                  finally { setRecovering(false); }
                }}
              ])}><Text style={{color:emerald,fontWeight:"600"}}>{recovering ? "Checking…" : "Recover linked recordings"}</Text></Pressable>}
          </View>
        }
        ListEmptyComponent={rows.length ? <Text style={styles.emptyBody}>No matching recordings. Try another search.</Text> :
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No recordings yet</Text>
            <Text style={styles.emptyBody}>
              From New, choose Record Khutbah to capture a lecture or reminder.
            </Text>
            <Pressable style={styles.cta} onPress={() => router.push("/recording/session")}>
              <Text style={styles.ctaTxt}>Start recording</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => router.push(`/recordings/${item.id}`)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.title?.trim() || "Untitled khutbah"}
              </Text>
              <Text style={styles.rowMeta}>
                {formatWhen(item.createdAt)} · {formatDurationShort(item.durationMillis)}{Object.keys(item.markerNotes ?? {}).length ? ` · ${Object.keys(item.markerNotes ?? {}).length} notes` : ""}
              </Text>
            </View>
            {item.linkedReflectionId ? (
              <View style={styles.badge}>
                <Text style={styles.badgeTxt}>Linked</Text>
              </View>
            ) : null}
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: stone },
  list: { padding: spacing.xl, paddingBottom: 48, gap: spacing.sm },
  header: { marginBottom: spacing.lg },
  title: {
    fontFamily: fontSerifHeading,
    fontSize: 28,
    color: ink,
    marginBottom: 4,
  },
  sub: { fontSize: fontSizes.sm, color: muted },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderColor: border,
    borderRadius: radii.lg,
    backgroundColor: cardBg,
    padding: spacing.lg,
  },
  rowTitle: { fontSize: fontSizes.md, fontWeight: "800", color: ink },
  rowMeta: { fontSize: fontSizes.sm, color: muted, marginTop: 4 },
  badge: {
    borderWidth: 1,
    borderColor: border,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeTxt: { fontSize: 11, fontWeight: "800", color: bronze },
  empty: { paddingVertical: 32, gap: spacing.md },
  emptyTitle: { fontFamily: fontSerifHeading, fontSize: 22, color: ink },
  emptyBody: { fontSize: fontSizes.md, color: muted, lineHeight: 22 },
  cta: {
    alignSelf: "flex-start",
    backgroundColor: emerald,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    minHeight: 48,
    justifyContent: "center",
  },
  ctaTxt: { color: "#fff", fontWeight: "800", fontSize: fontSizes.md },
});
