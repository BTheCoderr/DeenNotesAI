import { MARKER_NOTE_LIMIT } from "@shared/khutbah-session";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useNavigation, usePreventRemove } from "expo-router/react-navigation";
import { useRouter } from "expo-router";
import { useEffect, useLayoutEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { KhutbahPlayer } from "../../components/KhutbahPlayer";
import { DiscardConfirmSheet } from "../../components/mihrab/DiscardConfirmSheet";
import { Button } from "../../design-system/Button";
import { NoteInput } from "../../design-system/Fields";
import { Section } from "../../design-system/Row";
import { Skeleton, StateMessage } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { formatDurationShort } from "../../lib/khutbah-compose";
import {
  deleteKhutbahRecording,
  getKhutbahRecording,
  saveRecordingDetails,
} from "../../lib/khutbah-recordings-storage";
import { safeBack } from "../../lib/navigation/safe-back";
import { useTheme } from "../../theme/ThemeProvider";

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

type Props = { id: string; owner: string | null };

export function KhutbahRecordingDetailScreen({ id, owner }: Props) {
  const headerHeight = useHeaderHeight();
  const router = useRouter();
  const navigation = useNavigation();
  const { c, gutter } = useTheme();

  const [meta, setMeta] = useState<Awaited<ReturnType<typeof getKhutbahRecording>>>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [titleEdit, setTitleEdit] = useState("");
  const [discardNav, setDiscardNav] = useState<null | (() => void)>(null);

  useEffect(() => {
    let alive = true;
    void getKhutbahRecording(id, owner)
      .then((m) => {
        if (!alive) return;
        setLoaded(true);
        setNotes(m?.markerNotes ?? {});
        setMeta(m);
        setTitleEdit(m?.title ?? "");
      })
      .catch(() => {
        if (alive) {
          setMeta(null);
          setLoaded(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [id, owner]);

  useLayoutEffect(() => {
    navigation.setOptions({ title: titleEdit.trim() || "Recording" });
  }, [navigation, titleEdit]);

  const dirty =
    !!meta &&
    (titleEdit !== (meta.title ?? "") ||
      (meta.markersMs ?? []).some((ms) => (notes[ms] ?? "") !== (meta.markerNotes?.[ms] ?? "")));

  usePreventRemove(dirty || saving, ({ data }) => {
    if (saving) return;
    setDiscardNav(() => () => navigation.dispatch(data.action));
  });

  async function save() {
    if (saving || !dirty) return;
    setSaving(true);
    try {
      const next = await saveRecordingDetails(id, titleEdit, notes, owner);
      setMeta(next);
      setNotes(next.markerNotes);
      setTitleEdit(next.title ?? "");
    } catch {
      Alert.alert("Could not save", "Your edits are still here. Try again.");
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    Alert.alert("Remove recording?", "The audio file and its timestamp notes will be deleted from this device.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          void (async () => {
            try {
              await deleteKhutbahRecording(id, owner);
            } catch {
              Alert.alert("Deletion incomplete", "Check the recording and try again.");
              return;
            }
            safeBack(router, navigation, "/recordings");
          })(),
      },
    ]);
  }

  if (!meta) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
        <View style={{ padding: gutter }}>
          {loaded ? (
            <StateMessage title="Recording unavailable" body="This file is not on this device." />
          ) : (
            <>
              <Skeleton height={18} width="40%" />
              <View style={{ marginTop: 16 }}>
                <Skeleton height={120} />
              </View>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
      <DiscardConfirmSheet
        open={!!discardNav}
        body="Your title or timestamp notes have unsaved edits."
        keepLabel="Keep editing"
        discardLabel="Discard and leave"
        onKeep={() => setDiscardNav(null)}
        onDiscard={() => {
          const go = discardNav;
          setDiscardNav(null);
          go?.();
        }}
      />
      <KeyboardAvoidingView
        keyboardVerticalOffset={headerHeight}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <View style={{ flex: 1, paddingHorizontal: gutter, paddingBottom: 32, gap: 14 }}>
          <Text variant="small" tone="goldText" style={{ fontWeight: "700", letterSpacing: 1.2 }}>
            LOCAL RECORDING
          </Text>
          <Text variant="secondary">{formatWhen(meta.createdAt)}</Text>

          <NoteInput
            label="Recording title"
            placeholder="Optional title — e.g. Jumuah khutbah"
            value={titleEdit}
            onChangeText={setTitleEdit}
            editable={!saving}
          />

          <KhutbahPlayer markersMs={meta.markersMs} uri={meta.fileUri} durationMillis={meta.durationMillis} />

          {meta.markersMs?.length ? (
            <Section title="Timestamp notes" top={8}>
              <Text variant="secondary" style={{ marginBottom: 12 }}>
                Visible to anyone using this recording library on this device.
              </Text>
              {meta.markersMs.map((ms) => (
                <View key={ms} style={{ marginBottom: 14, gap: 6 }}>
                  <Text variant="small" tone="goldText" style={{ fontWeight: "700" }}>
                    {formatDurationShort(ms)}
                  </Text>
                  <NoteInput
                    label={`Note at ${formatDurationShort(ms)}`}
                    placeholder="What stood out here?"
                    multiline
                    maxLength={MARKER_NOTE_LIMIT}
                    editable={!saving}
                    value={notes[ms] ?? ""}
                    onChangeText={(text) => setNotes((prev) => ({ ...prev, [ms]: text }))}
                  />
                </View>
              ))}
            </Section>
          ) : null}

          {dirty || saving ? (
            <Button label={saving ? "Saving…" : "Save changes"} busy={saving} onPress={() => void save()} />
          ) : null}

          {!dirty && !saving ? (
            meta.linkedReflectionId ? (
              <Button
                kind="quiet"
                label="Open linked reflection"
                onPress={() => router.push(`/notes/${meta.linkedReflectionId}`)}
              />
            ) : (
              <Button
                label="Craft reflection"
                onPress={() =>
                  router.push(`/compose/record_khutbah?recordingId=${encodeURIComponent(meta.id)}`)
                }
              />
            )
          ) : null}

          <Button
            kind="destructive"
            label="Delete recording"
            disabled={dirty || saving}
            onPress={confirmDelete}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}