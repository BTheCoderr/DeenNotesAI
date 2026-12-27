import { useHeaderHeight } from "@react-navigation/elements";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { MARKER_NOTE_LIMIT } from "@shared/khutbah-session";
import { formatDurationShort } from "../../src/lib/khutbah-compose";
import { useNavigation, usePreventRemove } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useLayoutEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView, KeyboardAvoidingView, Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { KhutbahPlayer } from "../../src/components/KhutbahPlayer";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import {
  deleteKhutbahRecording,
  getKhutbahRecording,
  saveRecordingDetails,
} from "../../src/lib/khutbah-recordings-storage";
import { safeBack } from "../../src/lib/navigation/safe-back";
import {
  border,
  bronze,
  cardBg,
  emerald,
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

function RecordingDetailScreenInner({ owner }: { owner: string | null }) {
  const headerHeight = useHeaderHeight();
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const raw = params.id;
  const id = Array.isArray(raw) ? raw[0] : raw;

  const [meta, setMeta] = useState<Awaited<ReturnType<typeof getKhutbahRecording>>>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [titleEdit, setTitleEdit] = useState("");

  useEffect(() => {
    let alive = true;
    void getKhutbahRecording(id ?? "", owner).then((m) => {
      if (!alive) return;
      setLoaded(true);
      setNotes(m?.markerNotes ?? {});
      setMeta(m);
      setTitleEdit(m?.title ?? "");
    }).catch(() => { if (alive) { setMeta(null); setLoaded(true); } });
    return () => {
      alive = false;
    };
  }, [id, owner]);

  useLayoutEffect(() => {
    navigation.setOptions({ title: titleEdit.trim() || "Recording" });
  }, [navigation, titleEdit]);

  const dirty = !!meta && (titleEdit !== (meta.title ?? "") ||
    (meta.markersMs ?? []).some(ms => (notes[ms] ?? "") !== (meta.markerNotes?.[ms] ?? "")));

  usePreventRemove(dirty || saving, ({ data }) => {
    if (saving) return;
    Alert.alert("Discard changes?", "Your title or timestamp notes have unsaved edits.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => navigation.dispatch(data.action) },
    ]);
  });

  async function save() {
    if (!id || saving || !dirty) return;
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
    if (!id) return;
    Alert.alert("Remove recording?", "The audio file and its timestamp notes will be deleted from this device.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          void (async () => {
            try { await deleteKhutbahRecording(id, owner); }
            catch { Alert.alert("Deletion incomplete", "Check the recording and try deleting again."); return; }
            safeBack(router, navigation, "/recordings");
          })(),
      },
    ]);
  }

  if (!id) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.muted}>Missing recording id.</Text>
      </SafeAreaView>
    );
  }

  if (!meta) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.muted}>{loaded ? "Recording unavailable on this device." : "Opening recording…"}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <KeyboardAvoidingView keyboardVerticalOffset={headerHeight} behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        <Text style={styles.overline}>Local recording</Text>
        <Text style={styles.when}>{formatWhen(meta.createdAt)}</Text>

        <TextInput
          style={styles.input}
          placeholder="Optional title — e.g. Jumuah khutbah"
          placeholderTextColor={muted}
          value={titleEdit}
          onChangeText={setTitleEdit}
          editable={!saving}
        />

        <KhutbahPlayer markersMs={meta.markersMs} uri={meta.fileUri} durationMillis={meta.durationMillis} />

        {meta.markersMs?.length ? <Text style={styles.when}>Timestamp notes are visible to anyone using this recording library on this device.</Text> : null}
        {meta.markersMs?.map(ms => (
          <View key={ms} style={{ gap: 6 }}>
            <Text style={styles.overline}>{formatDurationShort(ms)}</Text>
            <TextInput multiline editable={!saving} style={styles.input} maxLength={MARKER_NOTE_LIMIT}
              accessibilityLabel={`Note at ${formatDurationShort(ms)}`} placeholder="What stood out here?"
              placeholderTextColor={muted} value={notes[ms] ?? ""}
              onChangeText={text => setNotes(prev => ({ ...prev, [ms]: text }))} />
          </View>
        ))}
        {dirty || saving ? <Pressable accessibilityRole="button" disabled={saving} style={styles.primary} onPress={() => void save()}>
          <Text style={styles.primaryTxt}>{saving ? "Saving…" : "Save changes"}</Text>
        </Pressable> : null}
        {!dirty && !saving && (meta.linkedReflectionId ? (
          <Pressable
            style={styles.linkReflect}
            onPress={() => router.push(`/notes/${meta.linkedReflectionId}`)}
          >
            <Text style={styles.linkReflectTxt}>Open linked reflection</Text>
          </Pressable>
        ) : (
          <Pressable
            style={styles.primary}
            onPress={() =>
              router.push(`/compose/record_khutbah?recordingId=${encodeURIComponent(meta.id)}`)
            }
          >
            <Text style={styles.primaryTxt}>Craft reflection</Text>
          </Pressable>
        ))}

        <Pressable disabled={dirty || saving} style={[styles.danger, (dirty || saving) && { opacity: 0.4 }]} onPress={confirmDelete}>
          <Text style={styles.dangerTxt}>Delete recording</Text>
        </Pressable>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default function RecordingDetailScreen() {
  const auth = useMobileSession();
  if (!auth.ready) return null;
  const owner = auth.session?.user.id ?? null;
  return <ScopedScreen key={owner ?? "guest"} owner={owner}/>;
}

function ScopedScreen({ owner }: { owner: string | null }) {
  return (
    <ScreenErrorBoundary scope="recording-detail">
      <RecordingDetailScreenInner owner={owner} />
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: stone },
  pad: { padding: spacing.xl, paddingBottom: 48, gap: spacing.md },
  overline: {
    fontSize: fontSizes.xs,
    fontWeight: "800",
    color: bronze,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  when: { fontSize: fontSizes.sm, color: muted },
  muted: { fontSize: fontSizes.sm, color: muted, padding: spacing.xl },
  input: {
    borderWidth: 1,
    borderColor: border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    fontSize: fontSizes.md,
    color: ink,
    backgroundColor: cardBg,
  },
  primary: {
    alignSelf: "flex-start",
    backgroundColor: emerald,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    minHeight: 48,
    justifyContent: "center",
  },
  primaryTxt: { color: "#fff", fontWeight: "800", fontSize: fontSizes.md },
  linkReflect: {
    alignSelf: "flex-start",
    paddingVertical: spacing.sm,
    minHeight: 44,
    justifyContent: "center",
  },
  linkReflectTxt: { color: emerald, fontWeight: "800", fontSize: fontSizes.md },
  danger: { alignSelf: "flex-start", paddingVertical: spacing.md },
  dangerTxt: { color: "#8b2942", fontWeight: "700", fontSize: fontSizes.sm },
});
