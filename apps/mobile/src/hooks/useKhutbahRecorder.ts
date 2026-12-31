import { meterLevel } from "@shared/khutbah-session";
import {
  AudioModule,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type AudioRecorder,
} from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AppState, Platform } from "react-native";

import { captureAppIssue } from "../lib/sentry/mobile";
import {
  pauseQuranForKhutbahRecording,
  setKhutbahRecordingActive,
} from "../lib/mobile-audio-coordinator";

async function removeTemp(uri?: string | null) {
  if (!uri) return;
  try { await FileSystem.deleteAsync(uri, { idempotent: true }); }
  catch { Alert.alert("Cleanup incomplete", "A temporary recording may remain on this device."); }
}

async function restorePlaybackMode() {
  if (Platform.OS !== "ios") return;
  await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, shouldPlayInBackground: false })
    .catch(() => { Alert.alert("Audio unavailable", "Reopen DeenNotes if playback sounds quiet."); });
}

/** The native recorder takes one flat object: shared settings plus this platform's own. */
function createRecorder(): AudioRecorder {
  const { android, ios, web, ...shared } = RecordingPresets.HIGH_QUALITY;
  const platform = Platform.OS === "ios" ? ios : Platform.OS === "android" ? android : web;
  // eslint-disable-next-line import/namespace -- AudioModule is a native object, not a namespace
  return new AudioModule.AudioRecorder({ ...shared, isMeteringEnabled: true, ...platform });
}

/** Stops and frees the recorder. Reads the URI and duration first: both reset once it stops. */
async function finishRecorder(rec: AudioRecorder): Promise<{ uri: string | null; durationMillis: number; error?: unknown }> {
  let uri: string | null = null;
  let durationMillis = 0;
  let error: unknown;
  try {
    uri = rec.uri;
    durationMillis = rec.getStatus().durationMillis;
    await rec.stop();
    uri = rec.uri ?? uri;
  } catch (e) {
    error = e ?? new Error("Recorder failed to stop");
  }
  try { rec.release(); } catch { /* already released */ }
  return { uri, durationMillis, error };
}

async function hasAudio(uri: string | null): Promise<boolean> {
  if (!uri) return false;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists && info.size > 0;
  } catch {
    return false;
  }
}

/** Shorter than this is a tap by mistake, not a khutbah. */
const WORTH_KEEPING_MS = 1000;

export type KhutbahRecorderPhase = "idle" | "recording" | "paused" | "interrupted";

/**
 * Lightweight recorder for khutbah capture. Pause/resume is only offered on Android; iOS uses Stop.
 */
export function useKhutbahRecorder(keepUnfinished: (recorded: { uri: string; durationMillis: number }) => Promise<void>): {
  phase: KhutbahRecorderPhase;
  starting: boolean;
  elapsedMs: number;
  level: number | null;
  permissionDenied: boolean;
  /** The microphone was allowed but recording could not begin. */
  startFailed: boolean;
  start: (background?: boolean) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => Promise<{ uri: string | null; durationMillis: number }>;
  discard: (pendingUri?: string) => Promise<void>;
  supportsPauseResume: boolean;
} {
  const startingRef = useRef(false);
  const mountedRef = useRef(true);
  const recordingRef = useRef<AudioRecorder | null>(null);
  const [starting, setStarting] = useState(false);
  const [phase, setPhase] = useState<KhutbahRecorderPhase>("idle");
  const [level, setLevel] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [startFailed, setStartFailed] = useState(false);

  const supportsPauseResume = Platform.OS === "android";
  const keep = useRef(keepUnfinished);
  useEffect(() => {
    keep.current = keepUnfinished;
  }, [keepUnfinished]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const rec = recordingRef.current;
      recordingRef.current = null;
      if (rec) {
        // The page can close without a choice, for example when the account changes. What was recorded is kept.
        const save = keep.current;
        void finishRecorder(rec)
          .then(async ({ uri, durationMillis }) => {
            if (uri && durationMillis >= WORTH_KEEPING_MS && (await hasAudio(uri))) await save({ uri, durationMillis });
            else await removeTemp(uri);
          })
          .catch((err) => captureAppIssue("khutbah_record_keep", err))
          .finally(() => {
            setKhutbahRecordingActive(false);
            void restorePlaybackMode();
          });
      }
    };
  }, []);

  useEffect(() => {
    if (phase !== "recording" && phase !== "interrupted") return;
    const rec = recordingRef.current;
    if (!rec) return;
    // expo-audio has no progress callback for recorders, so poll for level, time and interruptions.
    const check = () => {
      if (recordingRef.current !== rec) return;
      try {
        const status = rec.getStatus();
        setPhase(status.isRecording ? "recording" : "interrupted");
        setLevel(status.isRecording ? meterLevel(status.metering) : null);
        if (status.isRecording) setElapsedMs(status.durationMillis);
      } catch {
        setPhase("interrupted");
        setLevel(null);
      }
    };
    const timer = setInterval(check, 280);
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") check();
    });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [phase]);

  const discard = useCallback(async (pendingUri?: string) => {
    const rec = recordingRef.current;
    recordingRef.current = null;
    if (rec) {
      const { uri } = await finishRecorder(rec);
      await removeTemp(uri);
      await restorePlaybackMode();
    }
    await removeTemp(pendingUri);
    setKhutbahRecordingActive(false);
    setPhase("idle");
    setElapsedMs(0);
  }, []);

  const start = useCallback(async (background = false) => {
    if (recordingRef.current || startingRef.current) return;
    startingRef.current = true;
    setStarting(true);
    setLevel(null);
    let attemptedAudioMode = false;
    let pending: AudioRecorder | null = null;
    setPermissionDenied(false);
    setStartFailed(false);
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!mountedRef.current) return;
      if (!perm.granted) {
        setPermissionDenied(true);
        return;
      }
      attemptedAudioMode = true;
      // Claim the session first, so nothing can start playing between the quiet and the recording.
      setKhutbahRecordingActive(true);
      await pauseQuranForKhutbahRecording();
      const keepRecordingInBackground = Platform.OS === "ios" && background;
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
        shouldPlayInBackground: keepRecordingInBackground,
        allowsBackgroundRecording: keepRecordingInBackground,
      });
      if (!mountedRef.current) return;
      pending = createRecorder();
      await pending.prepareToRecordAsync();
      if (!mountedRef.current) return;
      pending.record();
      recordingRef.current = pending;
      pending = null;
      setElapsedMs(0);
      setPhase("recording");
    } catch (err) {
      if (!mountedRef.current) return;
      captureAppIssue("khutbah_record_start", err);
      setStartFailed(true);
      await discard();
    } finally {
      if (pending) {
        const { uri } = await finishRecorder(pending);
        await removeTemp(uri);
      }
      if (attemptedAudioMode && !recordingRef.current) {
        await restorePlaybackMode();
        setKhutbahRecordingActive(false);
      }
      startingRef.current = false;
      if (mountedRef.current) setStarting(false);
    }
  }, [discard]);

  const pause = useCallback(async () => {
    const rec = recordingRef.current;
    if (!rec || phase !== "recording") return;
    if (!supportsPauseResume) return;
    try {
      rec.pause();
      setPhase("paused");
    } catch {
      Alert.alert("Pause unavailable", "On this device, use Stop when you have captured enough.");
    }
  }, [phase, supportsPauseResume]);

  const resume = useCallback(async () => {
    const rec = recordingRef.current;
    if (!rec || phase !== "paused") return;
    try {
      rec.record();
      setPhase("recording");
    } catch {
      Alert.alert("Could not resume", "Please stop and save, or discard and record again.");
    }
  }, [phase]);

  const stop = useCallback(async () => {
    const rec = recordingRef.current;
    recordingRef.current = null;
    if (!rec) {
      setPhase("idle");
      return { uri: null, durationMillis: elapsedMs };
    }
    const result = await finishRecorder(rec);
    try {
      if (result.error) {
        captureAppIssue("khutbah_record_stop", result.error);
        if (!(await hasAudio(result.uri))) throw result.error;
        Alert.alert("Recording interrupted", "The phone stopped this recording early. What it captured is kept. Listen to it to check.");
      }
      const dur = result.durationMillis > 0 ? result.durationMillis : elapsedMs;
      setPhase("idle");
      setElapsedMs(0);
      return { uri: result.uri, durationMillis: dur };
    } catch {
      await removeTemp(result.uri);
      Alert.alert(
        "Recording interrupted",
        "The phone could not finish the file, so this recording was not kept.",
      );
      setPhase("idle");
      setElapsedMs(0);
      return { uri: null, durationMillis: elapsedMs };
    } finally {
      setKhutbahRecordingActive(false);
      await restorePlaybackMode();
    }
  }, [elapsedMs]);

  return {
    phase,
    starting,
    elapsedMs,
    level,
    permissionDenied,
    startFailed,
    start,
    pause,
    resume,
    stop,
    discard,
    supportsPauseResume,
  };
}
