import { MARKER_NOTE_LIMIT } from "@shared/khutbah-session";
import * as FileSystem from "expo-file-system/legacy";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useNavigation, usePreventRemove } from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DiscardConfirmSheet } from "../../src/components/mihrab/DiscardConfirmSheet";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { Button } from "../../src/design-system/Button";
import { HeaderBar } from "../../src/design-system/Chrome";
import { MarkerRow, RecordingControls, Waveform } from "../../src/design-system/Khutbah";
import { Sheet } from "../../src/design-system/Sheet";
import { StateMessage } from "../../src/design-system/Status";
import { Text } from "../../src/design-system/Text";
import { useKhutbahRecorder } from "../../src/hooks/useKhutbahRecorder";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { usePremium } from "../../src/hooks/usePremium";
import { usePremiumFeatureFlags } from "../../src/hooks/usePremiumFeatureFlags";
import { formatDurationShort } from "../../src/lib/khutbah-compose";
import { commitKhutbahRecording } from "../../src/lib/khutbah-recordings-storage";
import { safeBack } from "../../src/lib/navigation/safe-back";
import { setActivityFlag } from "../../src/lib/purchases/activity-flags";
import { showToast } from "../../src/lib/toast";
import { haptic } from "../../src/theme/haptics";
import { SceneTheme, useTheme } from "../../src/theme/ThemeProvider";

type Pending = { uri: string; durationMillis: number };

function Recording({ owner }: { owner: string | null }) {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const params = useLocalSearchParams<{ title?: string; locked?: string }>();
  const title = (typeof params.title === "string" ? params.title : "").trim();
  const recorder = useKhutbahRecorder();
  const { phase, starting, elapsedMs, level, permissionDenied, startFailed, start, pause, resume, stop, discard, supportsPauseResume } = recorder;

  const [pending, setPending] = useState<Pending | null>(null);
  const [markers, setMarkers] = useState<number[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const started = useRef(false);
  const mounted = useRef(true);
  const committing = useRef(false);
  const pendingUri = useRef<string | null>(null);

  useEffect(() => {
    setActivityFlag("recording", true);
    mounted.current = true;
    return () => {
      setActivityFlag("recording", false);
      mounted.current = false;
      if (!committing.current && pendingUri.current) void FileSystem.deleteAsync(pendingUri.current, { idempotent: true }).catch(() => {});
    };
  }, []);

  // Start recording was already pressed on the page before this one.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start(params.locked === "1");
  }, [params.locked, start]);

  const active = phase !== "idle" || pending !== null;

  usePreventRemove(active || saving || starting, () => {
    if (!starting && !saving) setAsking(true);
  });

  useEffect(() => {
    if (active || saving || starting) return;
    if (savedId) router.replace(`/recordings/${savedId}`);
    else if (leaving) safeBack(router, navigation, "/recordings");
  }, [active, leaving, navigation, router, savedId, saving, starting]);

  const save = useCallback(async () => {
    if (!active || committing.current) return;
    committing.current = true;
    setSaving(true);
    setSaveFailed(false);
    try {
      const { uri, durationMillis } = pending ?? (await stop());
      if (!uri) {
        // The recorder has already explained what happened.
        setLeaving(true);
        return;
      }
      pendingUri.current = uri;
      setPending({ uri, durationMillis });
      const meta = await commitKhutbahRecording({ owner, tempFileUri: uri, markersMs: markers, markerNotes: names, durationMillis, title });
      pendingUri.current = null;
      setPending(null);
      setSavedId(meta.id);
      haptic("success");
      showToast("Saved on this phone");
    } catch {
      setSaveFailed(true);
    } finally {
      committing.current = false;
      if (!mounted.current && pendingUri.current) void FileSystem.deleteAsync(pendingUri.current, { idempotent: true }).catch(() => {});
      setSaving(false);
    }
  }, [active, markers, names, owner, pending, stop, title]);

  async function throwAway() {
    setAsking(false);
    setSaveFailed(false);
    const uri = pending?.uri;
    pendingUri.current = null;
    await discard(uri);
    setPending(null);
    setLeaving(true);
  }

  if (!active && !starting && !savedId && !leaving) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <HeaderBar title={title || "New recording"} onBack={() => safeBack(router, navigation, "/recordings")} />
        <View style={{ paddingHorizontal: gutter }}>
          {permissionDenied ? (
            <>
              <StateMessage title="The microphone is off" body="DeenNotes needs it to record. You can allow it in iPhone Settings, then come back." action="Open Settings" onAction={() => void Linking.openSettings()} />
              <Button kind="text" label="Try again" onPress={() => void start(params.locked === "1")} />
            </>
          ) : startFailed ? (
            <StateMessage title="Recording did not start" body="Another app may be using the microphone." action="Try again" onAction={() => void start(params.locked === "1")} />
          ) : null}
        </View>
      </View>
    );
  }

  const time = formatDurationShort(pending?.durationMillis ?? elapsedMs);
  const status = saving
    ? "Saving on this phone"
    : pending
      ? "Not filed yet"
      : phase === "interrupted"
        ? "Interrupted. Finish to keep what was recorded."
        : phase === "recording"
          ? "Recording on this phone"
          : phase === "paused"
            ? "Paused"
            : "Getting the microphone ready";

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="light" />
      <HeaderBar title={title || "New recording"} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 24, paddingBottom: 20 }}>
          <Text variant="timer" center accessibilityLabel={`Recorded ${time}`} adjustsFontSizeToFit numberOfLines={1}>
            {time}
          </Text>
          <Text variant="secondary" center accessibilityLiveRegion="polite" style={{ marginTop: 8 }}>
            {status}
          </Text>
          <Waveform level={level ?? 0} active={phase === "recording" && level !== null} />
          {phase !== "idle" && !pending ? (
            <Button
              kind="quiet"
              icon="flag"
              label="Mark this moment"
              disabled={saving || phase !== "recording" || elapsedMs < 1}
              onPress={() => {
                const at = Math.floor(elapsedMs / 1000) * 1000;
                haptic("mark");
                setMarkers((prev) => (prev.includes(at) ? prev : [...prev, at]));
              }}
            />
          ) : null}
          <View style={{ marginTop: 10 }}>
            {markers.map((ms, index) => (
              <MarkerRow key={ms} first={index === 0} time={formatDurationShort(ms)} name={names[ms] ?? ""} maxLength={MARKER_NOTE_LIMIT} onName={(text) => setNames((prev) => ({ ...prev, [ms]: text }))} />
            ))}
          </View>
        </ScrollView>
        <View style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}>
          <RecordingControls
            paused={phase === "paused"}
            busy={saving || starting}
            onPause={supportsPauseResume && !pending && phase !== "interrupted" ? () => void (phase === "recording" ? pause() : resume()) : undefined}
            onStop={() => void save()}
            onDiscard={() => setAsking(true)}
          />
        </View>
      </KeyboardAvoidingView>
      <DiscardConfirmSheet
        open={asking}
        title="Discard this recording?"
        body="The audio and its markers cannot be brought back."
        keepLabel="Keep recording"
        discardLabel="Discard"
        onKeep={() => setAsking(false)}
        onDiscard={() => void throwAway()}
      />
      <Sheet open={saveFailed && !asking} title="The recording is safe, but not filed" onClose={() => setSaveFailed(false)}>
        <Text variant="secondary" style={{ marginBottom: 16 }}>
          Saving did not finish. The audio is still on this phone, so nothing was lost. Stay on this page until it is saved.
        </Text>
        <Button label="Try saving again" busy={saving} onPress={() => void save()} />
      </Sheet>
    </View>
  );
}

function Gate({ owner }: { owner: string | null }) {
  const router = useRouter();
  const navigation = useNavigation();
  const premium = usePremium();
  const { canSaveRecordings } = usePremiumFeatureFlags();
  const { c, gutter } = useTheme();
  if (!premium.isHydrated) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  if (premium.purchasesAvailable && !canSaveRecordings) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <HeaderBar title="Khutbah Studio" onBack={() => safeBack(router, navigation, "/recordings")} />
        <View style={{ paddingHorizontal: gutter }}>
          <StateMessage title="Recording is part of Plus" body="Writing notes stays free, during a khutbah or any other time." action="See what Plus adds" onAction={() => premium.openPaywall("khutbah_recording")} />
          <Button kind="text" label="Write a note instead" onPress={() => router.replace("/compose/plain_note")} />
        </View>
      </View>
    );
  }
  return (
    <SceneTheme scene="recording">
      <Recording owner={owner} />
    </SceneTheme>
  );
}

export default function RecordingRoute() {
  const auth = useMobileSession();
  if (!auth.ready) return null;
  const owner = auth.session?.user.id ?? null;
  return (
    <ScreenErrorBoundary scope="recording-session">
      <Gate key={owner ?? "guest"} owner={owner} />
    </ScreenErrorBoundary>
  );
}
