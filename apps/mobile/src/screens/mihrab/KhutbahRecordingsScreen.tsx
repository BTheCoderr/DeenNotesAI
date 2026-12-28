import { matchesRecording } from "@shared/khutbah-session";
import { useFocusEffect } from "expo-router/react-navigation";
import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert, FlatList, Pressable, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { KhutbahRecordingMeta } from "../../contracts/khutbah-recording";
import { Button } from "../../design-system/Button";
import { SearchField } from "../../design-system/Fields";
import { RecordingRow } from "../../design-system/Lists";
import { StateMessage } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { formatDurationShort } from "../../lib/khutbah-compose";
import { listKhutbahRecordings, recoverLinkedRecordings } from "../../lib/khutbah-recordings-storage";
import { useTheme } from "../../theme/ThemeProvider";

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

export function KhutbahRecordingsScreen({ owner }: { owner: string | null }) {
  const router = useRouter();
  const { c, gutter } = useTheme();
  const [rows, setRows] = useState<KhutbahRecordingMeta[]>([]);
  const [recovering, setRecovering] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      setRows(await listKhutbahRecordings(owner));
    } catch {
      setRows([]);
      Alert.alert("Recordings unavailable", "Please reopen your library.");
    }
  }, [owner]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const data = useMemo(() => rows.filter((row) => matchesRecording(row, query)), [rows, query]);

  const header = (
    <View style={{ marginBottom: 18, gap: 10 }}>
      <Text variant="title" accessibilityRole="header">
        Khutbah studio
      </Text>
      <Text variant="secondary">
        {owner
          ? "This account on this device. Older recordings linked to verified reflections can be recovered here."
          : "Guest recordings stay on this device for anyone using guest mode."}
      </Text>
      {owner ? (
        <Pressable
          accessibilityRole="button"
          disabled={recovering}
          onPress={() =>
            Alert.alert(
              "Recover older recordings?",
              "Check linked reflection IDs online. Audio stays here. Recovered recordings belong to this account.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Recover",
                  onPress: () => {
                    void (async () => {
                      setRecovering(true);
                      try {
                        const count = await recoverLinkedRecordings(owner);
                        await load();
                        Alert.alert("Recovery complete", `Recordings added: ${count}`);
                      } catch {
                        Alert.alert("Recovery incomplete", "Check your connection and retry.");
                      } finally {
                        setRecovering(false);
                      }
                    })();
                  },
                },
              ],
            )
          }
          style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}
        >
          <Text tone="emerald" style={{ fontWeight: "600" }}>
            {recovering ? "Checking…" : "Recover linked recordings"}
          </Text>
        </Pressable>
      ) : null}
      {rows.length ? (
        <SearchField
          label="Search titles and timestamp notes"
          value={query}
          onChangeText={setQuery}
          placeholder="Search titles and timestamp notes"
        />
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
      <FlatList
        keyboardShouldPersistTaps="handled"
        data={data}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 12, paddingBottom: 48 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load().finally(() => setRefreshing(false));
            }}
          />
        }
        ListHeaderComponent={header}
        ListEmptyComponent={
          rows.length ? (
            <StateMessage title="No matches" body="Try another search." />
          ) : (
            <View style={{ gap: 16, paddingTop: 12 }}>
              <StateMessage
                title="No recordings yet"
                body="From New, choose Record Khutbah to capture a lecture or reminder on this device."
              />
              <Button label="Start recording" onPress={() => router.push("/recording/session")} />
            </View>
          )
        }
        renderItem={({ item, index }) => {
          const markerCount = Object.keys(item.markerNotes ?? {}).length;
          const meta = `${formatWhen(item.createdAt)} · ${formatDurationShort(item.durationMillis)}${
            markerCount ? ` · ${markerCount} notes` : ""
          }`;
          return (
            <RecordingRow
              first={index === 0}
              title={item.title?.trim() || "Untitled khutbah"}
              meta={meta}
              linked={!!item.linkedReflectionId}
              onPress={() => router.push(`/recordings/${item.id}`)}
            />
          );
        }}
      />
    </SafeAreaView>
  );
}