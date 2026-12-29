import { matchesRecording } from "@shared/khutbah-session";
import { useNavigation, useRouter } from "expo-router";
import { useFocusEffect } from "expo-router/react-navigation";
import { useCallback, useMemo, useState } from "react";
import { Alert, FlatList, Platform, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { KhutbahRecordingMeta } from "../../contracts/khutbah-recording";
import { Button } from "../../design-system/Button";
import { HeaderBar } from "../../design-system/Chrome";
import { SearchField } from "../../design-system/Fields";
import { Row } from "../../design-system/Row";
import { ErrorNote } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { usePremium } from "../../hooks/usePremium";
import { formatDurationShort } from "../../lib/khutbah-compose";
import { listKhutbahRecordings, recoverLinkedRecordings } from "../../lib/khutbah-recordings-storage";
import { safeBack } from "../../lib/navigation/safe-back";
import { dayLabel } from "../../lib/notes/day-label";
import { useTheme } from "../../theme/ThemeProvider";

/** Khutbah Studio: name it, start recording, or listen back. */
export function KhutbahRecordingsScreen({ owner }: { owner: string | null }) {
  const router = useRouter();
  const navigation = useNavigation();
  const { c, gutter } = useTheme();
  const { isHydrated, isPremium, purchasesAvailable, assertPremiumOrPaywall } = usePremium();
  const [rows, setRows] = useState<KhutbahRecordingMeta[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [title, setTitle] = useState("");
  const [locked, setLocked] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(
    () =>
      listKhutbahRecordings(owner)
        .then((next) => {
          setRows(next);
          setFailed(false);
        })
        .catch(() => {
          setRows([]);
          setFailed(true);
        }),
    [owner],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const shown = useMemo(() => (rows ?? []).filter((row) => matchesRecording(row, query)), [rows, query]);

  function start() {
    if (!isHydrated || !assertPremiumOrPaywall("khutbah_recording")) return;
    const name = title.trim();
    setTitle("");
    router.push({ pathname: "/recording/session", params: { ...(name ? { title: name } : {}), ...(locked ? { locked: "1" } : {}) } });
  }

  function recover(account: string) {
    Alert.alert("Look for older recordings?", "This checks online which recordings on this phone belong to your account. The audio never leaves the phone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Look",
        onPress: () => {
          setRecovering(true);
          void recoverLinkedRecordings(account)
            .then(async (count) => {
              await load();
              Alert.alert(count ? "Recordings found" : "Nothing older was found", count ? `${count} added to your list.` : undefined);
            })
            .catch(() => Alert.alert("That did not finish", "Check your connection and try again."))
            .finally(() => setRecovering(false));
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["left", "right"]}>
      <HeaderBar title="Khutbah Studio" onBack={() => safeBack(router, navigation, "/(tabs)/reflect")} />
      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={shown}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 60 }}
        ListHeaderComponent={
          <View>
            <Text variant="title">Listen now, write later</Text>
            <Text variant="secondary" style={{ marginTop: 10, marginBottom: 18 }}>
              Audio stays on this phone. Ask the masjid before you record.
            </Text>
            <SearchField label="Title" icon={false} placeholder="Title, such as Friday khutbah" value={title} onChangeText={setTitle} maxLength={120} autoCorrect returnKeyType="done" />
            {Platform.OS === "ios" ? (
              <Row first kind="switch" title="Keep recording when locked" sub="The microphone stays on if you lock the phone or switch apps" value={locked} onPress={() => setLocked((on) => !on)} />
            ) : null}
            <Button icon="mic" label="Start recording" onPress={start} style={{ marginTop: 12 }} />
            {purchasesAvailable && isHydrated && !isPremium ? (
              <Text variant="small" center style={{ marginTop: 8 }}>Recording is part of Plus. Listening back is free.</Text>
            ) : null}
            <Text variant="heading" accessibilityRole="header" style={{ marginTop: 30, marginBottom: 6 }}>
              Recordings
            </Text>
            {(rows?.length ?? 0) > 5 ? <SearchField label="Search recordings" placeholder="Search titles and markers" value={query} onChangeText={setQuery} /> : null}
            {failed ? <ErrorNote>Your recordings could not be opened. Nothing was changed. Go back and open this page again.</ErrorNote> : null}
          </View>
        }
        ListEmptyComponent={rows && !failed ? <Text variant="secondary" style={{ paddingVertical: 8 }}>{rows.length ? "Nothing matches. Try another word." : "Nothing recorded yet."}</Text> : undefined}
        ListFooterComponent={
          owner ? (
            <Button kind="text" busy={recovering} label={recovering ? "Looking…" : "Look for older recordings"} onPress={() => recover(owner)} style={{ marginTop: 20 }} />
          ) : undefined
        }
        renderItem={({ item, index }) => {
          const markers = item.markersMs?.length ?? 0;
          const about = [dayLabel(item.createdAt), formatDurationShort(item.durationMillis), markers ? `${markers} ${markers === 1 ? "marker" : "markers"}` : ""];
          return <Row first={index === 0} title={item.title?.trim() || "Untitled recording"} sub={about.filter(Boolean).join(", ")} onPress={() => router.push(`/recordings/${item.id}`)} />;
        }}
      />
    </SafeAreaView>
  );
}
