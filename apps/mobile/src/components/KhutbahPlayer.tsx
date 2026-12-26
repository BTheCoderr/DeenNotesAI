import { Audio, type AVPlaybackStatus } from "expo-av";
import { useCallback, useEffect, useRef, useState } from "react";
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";

import { formatDurationShort } from "../lib/khutbah-compose";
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
} from "../theme";

type Props = {
  uri: string;
  durationMillis: number;
  markersMs?: number[];
  /** Optional subtitle e.g. "Recorded during this khutbah" */
  caption?: string;
};

export function KhutbahPlayer({ uri, durationMillis, caption, markersMs }: Props) {
  const soundRef = useRef<Audio.Sound | null>(null);
  const [positionMs, setPositionMs] = useState(0);
  const [nativeDuration, setNativeDuration] = useState<number | null>(null);
  const duration = nativeDuration ?? durationMillis;
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [trackWidth, setTrackWidth] = useState(1);
  const operationRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let activeSound: Audio.Sound | null = null;
    setPositionMs(0);
    setNativeDuration(null);
    setPlaying(false);
    setReady(false);
    setError(false);
    setBusy(false);
    operationRef.current = false;

    const onStatusUpdate = (s: AVPlaybackStatus) => {
      if (cancelled) return;
      if (!s.isLoaded) {
        setReady(false);
        setPlaying(false);
        if (s.error) setError(true);
        return;
      }
      setPositionMs(s.positionMillis ?? 0);
      if (typeof s.durationMillis === "number" && s.durationMillis > 0) setNativeDuration(s.durationMillis);
      setPlaying(s.isPlaying);
    };

    void (async () => {
      try {
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
        if (cancelled) return;
        const { sound, status } = await Audio.Sound.createAsync({ uri }, { shouldPlay: false }, onStatusUpdate);
        activeSound = sound;
        if (cancelled) {
          await sound.unloadAsync().catch(() => {});
          return;
        }
        if (!status.isLoaded) {
          setError(true);
          await sound.unloadAsync().catch(() => {});
          activeSound = null;
          return;
        }
        soundRef.current = sound;
        onStatusUpdate(status);
        setReady(true);
      } catch {
        if (!cancelled) {
          setReady(false);
          setError(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (soundRef.current === activeSound) soundRef.current = null;
      if (activeSound) void activeSound.unloadAsync().catch(() => {});
    };
  }, [uri, attempt]);

  const perform = useCallback(async (action: (sound: Audio.Sound) => Promise<unknown>) => {
    const sound = soundRef.current;
    if (!sound || operationRef.current) return;
    operationRef.current = true;
    setBusy(true);
    try {
      await action(sound);
    } catch {
      if (soundRef.current === sound) {
        setError(true);
        setReady(false);
        setPlaying(false);
      }
    } finally {
      if (soundRef.current === sound) {
        operationRef.current = false;
        setBusy(false);
      }
    }
  }, []);

  function togglePlay() {
    return perform(async (sound) => {
      const status = await sound.getStatusAsync();
      if (!status.isLoaded) throw new Error("Recording unavailable");
      if (status.isPlaying) await sound.pauseAsync();
      else {
        if (status.didJustFinish || (status.durationMillis != null && status.positionMillis >= status.durationMillis)) {
          await sound.setPositionAsync(0);
        }
        await sound.playAsync();
      }
    });
  }

  function seekToRatio(ratio: number) {
    if (duration <= 0 || !Number.isFinite(ratio)) return;
    return perform((sound) => sound.setPositionAsync(Math.round(Math.max(0, Math.min(1, ratio)) * duration)));
  }

  function skip(deltaMs: number) {
    if (duration <= 0) return;
    return perform(async (sound) => {
      const status = await sound.getStatusAsync();
      if (!status.isLoaded) throw new Error("Recording unavailable");
      await sound.setPositionAsync(Math.max(0, Math.min(duration, status.positionMillis + deltaMs)));
    });
  }

  const progress = duration > 0 ? Math.max(0, Math.min(1, positionMs / duration)) : 0;
  const disabled = !ready || busy || error;

  return (
    <View style={styles.card}>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
      {error ? (
        <View style={{ gap: spacing.sm }}>
          <Text accessibilityRole="alert" style={styles.caption}>This recording could not be played. Its audio file might be missing or unavailable. Your saved note has not been deleted.</Text>
          <Pressable accessibilityRole="button" style={styles.ghostSkip} onPress={() => setAttempt((value) => value + 1)}><Text style={styles.ghostSkipTxt}>Retry audio</Text></Pressable>
        </View>
      ) : !ready ? <Text style={styles.caption}>Loading recording…</Text> : null}
      <View style={styles.row}>
        <Pressable style={[styles.mainBtn, disabled && { opacity: 0.5 }]} accessibilityRole="button" onPress={() => void togglePlay()} disabled={disabled}>
          <Text style={styles.mainBtnTxt}>{playing ? "Pause" : "Play"}</Text>
        </Pressable>
        <Text style={styles.time}>
          {formatDurationShort(positionMs)} · {formatDurationShort(duration)}
        </Text>
      </View>

      <Pressable
        onLayout={(e: LayoutChangeEvent) => setTrackWidth(Math.max(1, e.nativeEvent.layout.width))}
        style={styles.trackWrap}
        disabled={disabled}
        accessibilityState={{ disabled }}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => { if (!disabled) void skip(e.nativeEvent.actionName === "increment" ? 15000 : -15000); }}
        onPress={(evt) => {
          const x = evt.nativeEvent.locationX;
          void seekToRatio(x / trackWidth);
        }}
        accessibilityRole="adjustable"
        accessibilityLabel="Seek recording"
      >
        <View style={styles.track} pointerEvents="none">
          <View style={[styles.trackFill, { width: `${progress * 100}%` }]} />
        </View>
      </Pressable>

      <View style={styles.skipRow}>
        <Pressable style={styles.ghostSkip} disabled={disabled} accessibilityRole="button" accessibilityLabel="Back 15 seconds" onPress={() => void skip(-15_000)}>
          <Text style={styles.ghostSkipTxt}>−15s</Text>
        </Pressable>
        <Pressable style={styles.ghostSkip} disabled={disabled} accessibilityRole="button" accessibilityLabel="Forward 15 seconds" onPress={() => void skip(15_000)}>
          <Text style={styles.ghostSkipTxt}>+15s</Text>
        </Pressable>
      </View>
      {markersMs?.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={styles.caption}>Timestamps</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {markersMs.map((ms, i) => (
              <Pressable key={ms} accessibilityRole="button" disabled={disabled || ms >= duration}
                accessibilityLabel={`Go to marker ${i + 1}, ${formatDurationShort(ms)}`}
                style={styles.ghostSkip} onPress={() => void perform(sound => sound.setPositionAsync(ms))}>
                <Text style={styles.ghostSkipTxt}>{formatDurationShort(ms)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: border,
    backgroundColor: cardBg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  caption: { fontSize: fontSizes.sm, color: muted, lineHeight: 20 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    flexWrap: "wrap",
  },
  mainBtn: {
    backgroundColor: emerald,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    minHeight: 44,
    justifyContent: "center",
  },
  mainBtnTxt: { color: "#fff", fontWeight: "700", fontSize: fontSizes.sm },
  time: {
    flex: 1,
    fontSize: fontSizes.sm,
    color: bronze,
    fontVariant: ["tabular-nums"],
    textAlign: "right",
  },
  trackWrap: { paddingVertical: spacing.sm },
  track: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: "rgba(0,0,0,0.06)",
    overflow: "hidden",
  },
  trackFill: {
    height: "100%",
    backgroundColor: emerald,
    opacity: 0.75,
    borderRadius: radii.pill,
  },
  skipRow: { flexDirection: "row", justifyContent: "center", gap: spacing.md },
  ghostSkip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 44 },
  ghostSkipTxt: { color: ink, fontWeight: "700", fontSize: fontSizes.sm },
});
