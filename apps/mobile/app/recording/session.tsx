import { MARKER_NOTE_LIMIT } from "@shared/khutbah-session";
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
import { forgetPending, keepPending, pendingFrom, type PendingRecording } from "../../src/lib/khutbah-pending";
import { commitKhutbahRecording } from "../../src/lib/khutbah-recordings-storage";
import { safeBack } from "../../src/lib/navigation/safe-back";
import { setActivityFlag } from "../../src/lib/purchases/activity-flags";
import { showToast } from "../../src/lib/toast";
import { haptic } from "../../src/theme/haptics";
import { SceneTheme, useTheme } from "../../src/theme/ThemeProvider";

type Pending = { uri: string; durationMillis: number; row: PendingRecording | null };

function Recording({ owner }: { owner: string | null }) {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const params = useLocalSearchParams<{ title?: string; locked?: string }>();
  const title = (typeof params.title === "string" ? params.title : "").trim();
  const [pending, setPending] = useState<Pending | null>(null);
  const [markers, setMarkers] = useState<number[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const started = useRef(false);
  const committing = useRef(false);

  /** Notes the finished audio before it is filed. Khutbah Studio files it later if anything stops that here. */
  const remember = useCallback(
    async ({ uri, durationMillis }: { uri: string; durationMillis: number }) => {
      const row = pendingFrom(uri, { durationMillis, markersMs: markers, markerNotes: names, title });
      if (row) await keepPending(owner, row);
      return row;
    },
    [markers, names, owner, title],
  );
  const keepUnfinished = useCallback(async (recorded: { uri: string; durationMillis: number }) => void (await remember(recorded)), [remember]);
  const { phase, starting, elapsedMs, level, permissionDenied, startFailed, start, pause, resume, stop, discard, supportsPauseResume } = useKhutbahRecorder(keepUnfinished);

  useEffect(() => {
    setActivityFlag("recording", true);
    return () => setActivityFlag("recording", false);
  }, []);

  // Start recording was already pressed on the page before this one.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start(params.locked === "1");
  }, [params.locked, start]);

  const active = phase !== "idle" || pending !== null;

  // While the microphone is getting ready there is nothing to lose, so leaving is allowed and start cleans up after itself.
  usePreventRemove(active || saving, () => {
    if (!saving) setAsking(true);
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
      let held = pending;
      if (!held) {
        const { uri, durationMillis } = await stop();
        if (!uri) {
          // The recorder has already explained what happened.
          setLeaving(true);
          return;
        }
        // If the phone cannot write this note, filing below is still tried.
        held = { uri, durationMillis, row: await remember({ uri, durationMillis }).catch(() => null) };
        setPending(held);
      }
      const { uri, durationMillis, row } = held;
      const meta = await commitKhutbahRecording({ owner, tempFileUri: uri, markersMs: markers, markerNotes: names, durationMillis, title, id: row?.id });
      if (row) await forgetPending(owner, row.id).catch(() => {});
      setPending(null);
      setSavedId(meta.id);
      haptic("success");
      showToast("Saved on this phone");
    } catch {
      setSaveFailed(true);
    } finally {
      committing.current = false;
      setSaving(false);
    }
  }, [active, markers, names, owner, pending, remember, stop, title]);

  async function throwAway() {
    setAsking(false);
    setSaveFailed(false);
    if (pending?.row) await forgetPending(owner, pending.row.id).catch(() => {});
    await discard(pending?.uri);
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
      <HeaderBar title={title || "New recording"} onBack={active || saving ? undefined : () => safeBack(router, navigation, "/recordings")} />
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
          Saving did not finish. The audio is still on this phone, so nothing was lost. Try again now, or Khutbah Studio will file it the next time you open it.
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
  // Once the recorder is open, a later answer about the subscription must not close it on a khutbah in progress.
  const [open, setOpen] = useState(false);
  const allowed = premium.isHydrated && (!premium.purchasesAvailable || canSaveRecordings);
  if (allowed && !open) setOpen(true);
  if (!premium.isHydrated && !open) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  if (!allowed && !open) {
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
