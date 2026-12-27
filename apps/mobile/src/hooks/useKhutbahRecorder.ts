import * as FileSystem from "expo-file-system/legacy";

async function removeTemp(uri?: string | null) {
  if (!uri) return;
  try { await FileSystem.deleteAsync(uri, { idempotent: true }); }
  catch { Alert.alert("Cleanup incomplete", "A temporary recording may remain on this device."); }
}
import { meterLevel } from "@shared/khutbah-session";
import { Audio } from "expo-av";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AppState, Platform } from "react-native";

import { captureAppIssue } from "../lib/sentry/mobile";

async function restorePlaybackMode() {
  if (Platform.OS !== "ios") return;
  await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true, staysActiveInBackground: false })
    .catch(() => { Alert.alert("Audio unavailable", "Reopen DeenNotes if playback sounds quiet."); });
}

export type KhutbahRecorderPhase = "idle" | "recording" | "paused" | "interrupted";

/**
 * Lightweight recorder for khutbah capture. Pause/resume exposed on Android (API 24+); iOS expo-av only supports pause on Android per SDK typing.
 */
export function useKhutbahRecorder(): {
  phase: KhutbahRecorderPhase;
  starting: boolean;
  elapsedMs: number;
  level: number | null;
  permissionDenied: boolean;
  start: (background?: boolean) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => Promise<{ uri: string | null; durationMillis: number }>;
  discard: (pendingUri?: string) => Promise<void>;
  supportsPauseResume: boolean;
} {
  const startingRef = useRef(false);
  const mountedRef = useRef(true);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const [starting, setStarting] = useState(false);
  const [phase, setPhase] = useState<KhutbahRecorderPhase>("idle");
  const [level, setLevel] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const supportsPauseResume = Platform.OS === "android";

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const rec = recordingRef.current;
      recordingRef.current = null;
      if (rec) void rec.stopAndUnloadAsync().catch(() => {}).then(() => removeTemp(rec.getURI())).finally(restorePlaybackMode);
    };
  }, []);

  useEffect(() => {
    if (phase !== "recording" && phase !== "interrupted") return;
    const rec = recordingRef.current;
    if (!rec) return;
    let active = true;
    const check = async () => {
      try {
        const status = await rec.getStatusAsync();
        if (!active || recordingRef.current !== rec) return;
        setPhase(status.isRecording ? "recording" : "interrupted");
        if (!status.isRecording) setLevel(null);
      } catch {
        if (active && recordingRef.current === rec) setPhase("interrupted");
      }
    };
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") void check();
    });
    return () => { active = false; subscription.remove(); };
  }, [phase]);

  const discard = useCallback(async (pendingUri?: string) => {
    const rec = recordingRef.current;
    recordingRef.current = null;
    if (rec) {
      try {
        await rec.stopAndUnloadAsync();
      } catch {
        /* already unloaded or too short */
      } finally {
        await removeTemp(rec.getURI());
        await restorePlaybackMode();
      }
    }
    await removeTemp(pendingUri);
    setPhase("idle");
    setElapsedMs(0);
  }, []);

  const start = useCallback(async (background = false) => {
    if (recordingRef.current || startingRef.current) return;
    startingRef.current = true;
    setStarting(true);
    setLevel(null);
    let attemptedAudioMode = false;
    setPermissionDenied(false);
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!mountedRef.current) return;
      if (!perm.granted) {
        setPermissionDenied(true);
        return;
      }
      attemptedAudioMode = true;
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: Platform.OS === "ios" && background,
      });
      if (!mountedRef.current) return;
      let current: Audio.Recording | null = null;
      const { recording } = await Audio.Recording.createAsync(
        { ...Audio.RecordingOptionsPresets.HIGH_QUALITY, isMeteringEnabled: true },
        (status) => {
          if (!mountedRef.current || !current || current !== recordingRef.current) return;
          if (!status.isRecording) {
            setLevel(null);
            setPhase(prev => prev === "recording" ? "interrupted" : prev);
            return;
          }
          setPhase(prev => prev === "interrupted" ? "recording" : prev);
          setLevel(meterLevel(status.metering));
          if (typeof status.durationMillis === "number") {
            setElapsedMs(status.durationMillis);
          }
        },
        280,
      );
      if (!mountedRef.current) {
        await recording.stopAndUnloadAsync().catch(() => {});
        await removeTemp(recording.getURI());
        return;
      }
      current = recording;
      recordingRef.current = recording;
      setElapsedMs(0);
      setPhase("recording");
    } catch (err) {
      if (!mountedRef.current) return;
      captureAppIssue("khutbah_record_start", err);
      Alert.alert("Could not start", "Microphone recording failed to start. Try again briefly.");
      await discard();
    } finally {
      if (attemptedAudioMode && !recordingRef.current) await restorePlaybackMode();
      startingRef.current = false;
      if (mountedRef.current) setStarting(false);
    }
  }, [discard]);

  const pause = useCallback(async () => {
    const rec = recordingRef.current;
    if (!rec || phase !== "recording") return;
    if (!supportsPauseResume) return;
    try {
      await rec.pauseAsync();
      setPhase("paused");
    } catch {
      Alert.alert("Pause unavailable", "On this device, use Stop when you have captured enough.");
    }
  }, [phase, supportsPauseResume]);

  const resume = useCallback(async () => {
    const rec = recordingRef.current;
    if (!rec || phase !== "paused") return;
    try {
      await rec.startAsync();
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
    try {
      const status = await rec.stopAndUnloadAsync();
      const uri = rec.getURI();
      const dur =
        typeof status.durationMillis === "number" ? status.durationMillis : elapsedMs;
      setPhase("idle");
      setElapsedMs(0);
      return { uri, durationMillis: dur };
    } catch (err) {
      await removeTemp(rec.getURI());
      captureAppIssue("khutbah_record_stop", err);
      Alert.alert(
        "Recording interrupted",
        "The file could not be finalized. Keep this screen open and try a shorter capture.",
      );
      setPhase("idle");
      setElapsedMs(0);
      return { uri: null, durationMillis: elapsedMs };
    } finally {
      await restorePlaybackMode();
    }
  }, [elapsedMs]);

  return {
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
  };
}
