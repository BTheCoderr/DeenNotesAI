import * as FileSystem from "expo-file-system/legacy";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { useNavigation, usePreventRemove } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useKhutbahRecorder } from "../../src/hooks/useKhutbahRecorder";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { formatDurationShort } from "../../src/lib/khutbah-compose";
import { commitKhutbahRecording } from "../../src/lib/khutbah-recordings-storage";
import { safeBack } from "../../src/lib/navigation/safe-back";
import { usePremium } from "../../src/hooks/usePremium";
import { usePremiumFeatureFlags } from "../../src/hooks/usePremiumFeatureFlags";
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

function KhutbahRecordingSessionScreen({ owner }: { owner: string | null }) {
  const router = useRouter();
  const navigation = useNavigation();
  const premium = usePremium();
  const { canSaveRecordings } = usePremiumFeatureFlags();
  const {
    phase,
    starting,
    elapsedMs,
    level,
    permissionDenied,
    start,
    pause,
    resume,
    stop,
    discard,
    supportsPauseResume,
  } = useKhutbahRecorder();

  const [savedId, setSavedId] = useState<string | null>(null);
  const [background, setBackground] = useState(false);
  const [pending, setPending] = useState<{ uri: string; durationMillis: number } | null>(null);
  const [markers, setMarkers] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  const pendingUri = useRef<string | null>(null);
  const mounted = useRef(true);
  const committing = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (!committing.current && pendingUri.current)
        void FileSystem.deleteAsync(pendingUri.current, {idempotent:true}).catch(() => {});
    };
  }, []);

  const active = phase !== "idle" || pending !== null;

  useLayoutEffect(() => {
    navigation.setOptions({ title: "Khutbah" });
  }, [navigation]);

  usePreventRemove(active || saving || starting, ({ data }) => {
    if (starting || saving) return;
    Alert.alert("Leave without saving?", "The recording and timestamps will be discarded.", [
      { text: "Stay", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: async () => {
        await discard(pending?.uri);
        pendingUri.current = null;
        setPending(null);
        navigation.dispatch(data.action);
      } },
    ]);
  });

  useEffect(() => {
    if (savedId && !active && !saving) router.replace(`/recordings/${savedId}`);
  }, [savedId, active, saving, router]);

  const onStopAndSave = useCallback(async () => {
    if (!active || saving || committing.current) return;
    committing.current = true;
    setSaving(true);
    try {
      const { uri, durationMillis } = pending ?? await stop();
      if (!uri) {
        Alert.alert("Could not save", "No audio file was created. Try recording again.");
        return;
      }
      pendingUri.current = uri;
      setPending({ uri, durationMillis });
      const meta = await commitKhutbahRecording({
        owner, tempFileUri: uri,
        markersMs: markers,
        durationMillis,
      });
      setPending(null);
      pendingUri.current = null;
      setSavedId(meta.id);
    } catch {
      Alert.alert("Could not save", "Keep this screen open and retry saving the recording.");
    } finally {
      committing.current = false;
      if (!mounted.current && pendingUri.current)
        void FileSystem.deleteAsync(pendingUri.current, { idempotent: true }).catch(() => {});
      setSaving(false);
    }
  }, [active, saving, pending, stop, markers, owner]);

  const hint = useMemo(() => {
    if (pending) return "Audio capture ended. Retry saving before you leave.";
    if (phase === "interrupted") return "Recording was interrupted. Try saving the audio captured so far.";
    if (permissionDenied) {
      return "Microphone access is off. Enable it in Settings to capture here.";
    }
    if (!supportsPauseResume && Platform.OS === "ios") {
      return background ? "The microphone can stay on when you lock your phone or switch apps. Return here to stop." : "Keep this screen open while recording.";
    }
    if (!supportsPauseResume && Platform.OS === "android") {
      return "Recording stops if you leave this screen — stay here until you stop & save.";
    }
    if (supportsPauseResume) {
      return "Pause if you need a quiet moment; resume when the speaker continues.";
    }
    return "Capture what you can; you can add written notes when you craft the reflection.";
  }, [permissionDenied, supportsPauseResume, background, pending, phase]);

  const gateRecording =
    premium.purchasesAvailable && premium.isHydrated && !canSaveRecordings;

  if (!premium.isHydrated) {
    return (
      <SafeAreaView style={[styles.safe, { justifyContent: "center", alignItems: "center" }]} edges={["top", "bottom", "left", "right"]}>
        <ActivityIndicator size="large" color={emerald} />
      </SafeAreaView>
    );
  }

  if (gateRecording) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom", "left", "right"]}>
        <View style={styles.inner}>
          <Text style={styles.overline}>DeenNotes Plus</Text>
          <Text style={styles.title}>Khutbah recording</Text>
          <Text style={styles.lead}>
            Local khutbah audio capture is available with DeenNotes Plus.
          </Text>
          <Pressable style={styles.primary} onPress={() => premium.openPaywall("khutbah_recording")}>
            <Text style={styles.primaryTxt}>Explore Plus calmly</Text>
          </Pressable>
          <Pressable style={styles.ghost} onPress={() => safeBack(router, navigation, "/new-sheet")}>
            <Text style={styles.ghostTxt}>Return to New reflection</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom", "left", "right"]}>
      <ScrollView contentContainerStyle={[styles.inner, { flex: 0, flexGrow: 1 }]}>
        <Text style={styles.overline}>Local only</Text>
        <Text style={styles.title}>Khutbah Studio</Text>
        <Text style={styles.lead}>Record only with permission. Audio stays on this device unless you choose to share it.</Text>
        <Text style={styles.lead}>{hint}</Text>

        {Platform.OS === "ios" && !active ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <Text style={[styles.lead, { flex: 1 }]}>Keep recording when locked or in another app</Text>
            <Switch accessibilityLabel="Continue recording in background" value={background}
              disabled={starting || saving} onValueChange={setBackground} />
          </View>
        ) : null}
        <View style={styles.card}>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, phase === "recording" && { backgroundColor: emerald }]} />
            <Text style={styles.lead}>{saving ? "Saving…" : pending ? "Unsaved recording" : phase === "interrupted" ? "Interrupted" : phase === "recording" ? "Recording" : phase === "paused" ? "Paused" : "Ready to record"}</Text>
          </View>
          <Text style={styles.timer} accessibilityLabel={`Elapsed recording time ${formatDurationShort(pending?.durationMillis ?? elapsedMs)}`}>
            {formatDurationShort(pending?.durationMillis ?? elapsedMs)}
          </Text>
          {phase === "recording" && level !== null ? (
            <View accessibilityRole="progressbar" accessibilityLabel="Microphone level"
              accessibilityValue={{ min: 0, max: 100, now: Math.round(level * 100) }}
              style={{ width: "100%", height: 8, borderRadius: 4, backgroundColor: border, overflow: "hidden" }}>
              <View style={{ backgroundColor: emerald, height: 8, width: `${level * 100}%` }} />
            </View>
          ) : null}
          {active && !pending ? <>
            <Pressable accessibilityRole="button" style={styles.secondary} disabled={saving || phase !== "recording" || elapsedMs < 1}
              onPress={() => {
                const ms = Math.floor(elapsedMs);
                setMarkers(prev => prev.includes(ms) ? prev : [...prev, ms]);
              }}>
              <Text style={styles.secondaryTxt}>Add timestamp</Text>
            </Pressable>
            {markers.length ? <Text style={styles.lead}>Marked {formatDurationShort(markers[markers.length - 1])} · {markers.length} total</Text> : null}
          </> : null}
        </View>

        {!active ? (
          <Pressable
            style={styles.primary}
            onPress={() => { setMarkers([]); void start(background); }}
            disabled={saving || starting}
            accessibilityRole="button"
            accessibilityLabel="Start recording"
          >
            <Text style={styles.primaryTxt}>{starting ? "Preparing microphone…" : "Begin capture"}</Text>
          </Pressable>
        ) : (
          <View style={styles.row}>
            {supportsPauseResume && !pending && phase !== "interrupted" && !saving ? (
              phase === "recording" ? (
                <Pressable style={styles.secondary} onPress={() => void pause()}>
                  <Text style={styles.secondaryTxt}>Pause</Text>
                </Pressable>
              ) : (
                <Pressable style={styles.secondary} onPress={() => void resume()}>
                  <Text style={styles.secondaryTxt}>Resume</Text>
                </Pressable>
              )
            ) : null}
            <Pressable
              style={[styles.primary, styles.primaryGrow]}
              onPress={() => void onStopAndSave()}
              disabled={saving}
            >
              <Text style={styles.primaryTxt}>{saving ? "Saving…" : pending ? "Retry save" : "Stop & save"}</Text>
            </Pressable>
          </View>
        )}

        {active ? (
          <Pressable
            style={styles.ghost}
            disabled={saving}
            onPress={() => {
              Alert.alert("Discard capture?", "Delete this temporary recording and its timestamps?", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Discard",
                  style: "destructive",
                  onPress: () => { pendingUri.current = null; setPending(null); void discard(pending?.uri); },
                },
              ]);
            }}
          >
            <Text style={styles.ghostTxt}>Discard</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.ghost} disabled={starting} onPress={() => safeBack(router, navigation, "/(tabs)")}>
            <Text style={styles.ghostTxt}>Close</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

export default function KhutbahRecordingSessionScreenExported() {
  const auth = useMobileSession();
  if (!auth.ready) return null;
  const owner = auth.session?.user.id ?? null;
  return <ScopedScreen key={owner ?? "guest"} owner={owner}/>;
}

function ScopedScreen({ owner }: { owner: string | null }) {
  return (
    <ScreenErrorBoundary scope="recording-session">
      <KhutbahRecordingSessionScreen owner={owner} />
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: stone },
  inner: { flex: 1, padding: spacing.xl, gap: spacing.lg },
  overline: {
    fontSize: fontSizes.xs,
    fontWeight: "800",
    color: bronze,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  title: {
    fontFamily: fontSerifHeading,
    fontSize: 26,
    color: ink,
    lineHeight: 32,
  },
  lead: { fontSize: fontSizes.sm, color: muted, lineHeight: 22 },
  card: {
    borderWidth: 1,
    borderColor: border,
    borderRadius: radii.lg,
    backgroundColor: cardBg,
    padding: spacing.xl,
    gap: spacing.lg,
    alignItems: "center",
  },
  statusRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: muted },
  timer: {
    fontSize: 52,
    fontVariant: ["tabular-nums"],
    color: ink,
    fontWeight: "600",
  },
  row: { flexDirection: "row", gap: spacing.sm, alignItems: "stretch" },
  primary: {
    alignSelf: "stretch",
    backgroundColor: emerald,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.pill,
    minHeight: 52,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryGrow: { flex: 1 },
  primaryTxt: { color: "#fff", fontWeight: "800", fontSize: fontSizes.md },
  secondary: {
    borderWidth: 1,
    borderColor: border,
    borderRadius: radii.pill,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 52,
    justifyContent: "center",
    backgroundColor: cardBg,
  },
  secondaryTxt: { color: ink, fontWeight: "800", fontSize: fontSizes.md },
  ghost: { alignSelf: "center", paddingVertical: spacing.md, minHeight: 44, justifyContent: "center" },
  ghostTxt: { color: muted, fontWeight: "700", fontSize: fontSizes.sm },
});
