import * as FileSystem from "expo-file-system/legacy";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { useNavigation, usePreventRemove } from "expo-router/react-navigation";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Alert, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useKhutbahRecorder } from "../../src/hooks/useKhutbahRecorder";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { DiscardConfirmSheet } from "../../src/components/mihrab/DiscardConfirmSheet";
import { Button } from "../../src/design-system/Button";
import { RecordingControls, Waveform } from "../../src/design-system/Khutbah";
import { Row } from "../../src/design-system/Row";
import { ErrorNote, Skeleton } from "../../src/design-system/Status";
import { Text } from "../../src/design-system/Text";
import { formatDurationShort } from "../../src/lib/khutbah-compose";
import { commitKhutbahRecording } from "../../src/lib/khutbah-recordings-storage";
import { safeBack } from "../../src/lib/navigation/safe-back";
import { usePremium } from "../../src/hooks/usePremium";
import { usePremiumFeatureFlags } from "../../src/hooks/usePremiumFeatureFlags";
import { setActivityFlag } from "../../src/lib/purchases/activity-flags";
import { SceneTheme, useTheme } from "../../src/theme/ThemeProvider";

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
  useEffect(() => {
    setActivityFlag("recording", true);
    return () => setActivityFlag("recording", false);
  }, []);
  const [background, setBackground] = useState(false);
  const [pending, setPending] = useState<{ uri: string; durationMillis: number } | null>(null);
  const [markers, setMarkers] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [discardNav, setDiscardNav] = useState<null | (() => void)>(null);
  const { c, gutter } = useTheme();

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
    setDiscardNav(() => () => {
      void (async () => {
        await discard(pending?.uri);
        pendingUri.current = null;
        setPending(null);
        navigation.dispatch(data.action);
      })();
    });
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
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center", alignItems: "center" }} edges={["top", "bottom", "left", "right"]}>
        <Skeleton height={48} width={120} />
      </SafeAreaView>
    );
  }

  if (gateRecording) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "bottom", "left", "right"]}>
        <View style={{ padding: gutter, gap: 16 }}>
          <Text variant="title">Khutbah recording</Text>
          <Text variant="secondary">Local khutbah audio capture is available with DeenNotes Plus.</Text>
          <Button label="Explore Plus" onPress={() => premium.openPaywall("khutbah_recording")} />
          <Button kind="text" label="Return to New" onPress={() => safeBack(router, navigation, "/new-sheet")} />
        </View>
      </SafeAreaView>
    );
  }

  const showControls = active && !pending;
  const statusLabel = saving
    ? "Saving…"
    : pending
      ? "Unsaved recording"
      : phase === "interrupted"
        ? "Interrupted"
        : phase === "recording"
          ? "Recording on this phone"
          : phase === "paused"
            ? "Paused"
            : "Ready to record";

  return (
    <SceneTheme scene={phase === "recording" ? "recording" : null}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "bottom", "left", "right"]}>
        <DiscardConfirmSheet
          open={!!discardNav}
          title="Leave without saving?"
          body="The recording and timestamps will be discarded."
          keepLabel="Stay"
          discardLabel="Discard and leave"
          onKeep={() => setDiscardNav(null)}
          onDiscard={() => {
            setDiscardNav(null);
            discardNav?.();
          }}
        />
        <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 32, gap: 16 }}>
          <Text variant="small" tone="goldText" style={{ fontWeight: "700", letterSpacing: 1.2 }}>
            LOCAL ONLY
          </Text>
          <Text variant="secondary">{hint}</Text>
          {permissionDenied ? (
            <ErrorNote>Microphone access is off. Enable it in Settings to capture here.</ErrorNote>
          ) : null}

          {Platform.OS === "ios" && !active ? (
            <Row
              first
              kind="switch"
              title="Keep recording when locked"
              sub="Microphone can stay on when you switch apps"
              value={background}
              disabled={starting || saving}
              onPress={() => setBackground((b) => !b)}
            />
          ) : null}

          <Text variant="secondary" accessibilityLiveRegion="polite">
            {statusLabel}
          </Text>
          <Text
            variant="timer"
            center
            accessibilityLabel={`Elapsed recording time ${formatDurationShort(pending?.durationMillis ?? elapsedMs)}`}
          >
            {formatDurationShort(pending?.durationMillis ?? elapsedMs)}
          </Text>
          {phase === "recording" && level !== null ? <Waveform level={level} active /> : null}

          {active && !pending ? (
            <>
              <Button
                kind="quiet"
                icon="flag"
                label="Mark this moment"
                disabled={saving || phase !== "recording" || elapsedMs < 1}
                onPress={() => {
                  const ms = Math.floor(elapsedMs);
                  setMarkers((prev) => (prev.includes(ms) ? prev : [...prev, ms]));
                }}
              />
              {markers.length ? (
                <Text variant="secondary">
                  Marked {formatDurationShort(markers[markers.length - 1])} · {markers.length} total
                </Text>
              ) : null}
            </>
          ) : null}

          {!active ? (
            <Button
              label={starting ? "Preparing microphone…" : "Begin capture"}
              busy={starting}
              disabled={saving}
              onPress={() => {
                setMarkers([]);
                void start(background);
              }}
            />
          ) : showControls ? (
            <RecordingControls
              paused={phase === "paused"}
              busy={saving}
              onPause={
                supportsPauseResume && phase !== "interrupted"
                  ? () => void (phase === "recording" ? pause() : resume())
                  : undefined
              }
              onStop={() => void onStopAndSave()}
              onDiscard={() =>
                Alert.alert("Discard recording?", "This cannot be undone.", [
                  { text: "Keep", style: "cancel" },
                  { text: "Discard", style: "destructive", onPress: () => void discard() },
                ])
              }
            />
          ) : (
            <Button
              label={saving ? "Saving…" : pending ? "Retry save" : "Stop & save"}
              busy={saving}
              onPress={() => void onStopAndSave()}
            />
          )}

          {active ? (
            <Button
              kind="destructive"
              label="Discard capture"
              disabled={saving}
              onPress={() =>
                Alert.alert("Discard capture?", "Delete this temporary recording and its timestamps?", [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Discard",
                    style: "destructive",
                    onPress: () => {
                      pendingUri.current = null;
                      setPending(null);
                      void discard(pending?.uri);
                    },
                  },
                ])
              }
            />
          ) : (
            <Button kind="text" label="Close" disabled={starting} onPress={() => safeBack(router, navigation, "/(tabs)")} />
          )}
        </ScrollView>
      </SafeAreaView>
    </SceneTheme>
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

