import { setAudioModeAsync } from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { PlayerControls, Scrubber } from "../design-system/Khutbah";
import { ErrorNote, Skeleton } from "../design-system/Status";
import { Text } from "../design-system/Text";
import { useTheme } from "../theme/ThemeProvider";
import {
  createManagedPlayer,
  type ManagedPlayer,
  type PlayerSnapshot,
} from "../lib/audio/managed-player";
import { formatDurationShort } from "../lib/khutbah-compose";
import {
  cyclePlaybackRate,
  normalizePlaybackRate,
  type QuranPlaybackRate,
} from "../lib/quran/quran-playback-policy";

type Props = {
  uri: string;
  durationMillis: number;
  markersMs?: number[];
  caption?: string;
};

export function KhutbahPlayer(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return <KhutbahPlayerSession key={`${props.uri}:${attempt}`} {...props} onRetry={() => setAttempt((v) => v + 1)} />;
}

function KhutbahPlayerSession({ uri, durationMillis, caption, markersMs, onRetry }: Props & { onRetry: () => void }) {
  const { gutter } = useTheme();
  const playerRef = useRef<ManagedPlayer | null>(null);
  const [positionMs, setPositionMs] = useState(0);
  const [nativeDuration, setNativeDuration] = useState<number | null>(null);
  const duration = nativeDuration ?? durationMillis;
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [rate, setRate] = useState<QuranPlaybackRate>(1);
  const rateRef = useRef<QuranPlaybackRate>(1);
  const operationRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let active: ManagedPlayer | null = null;
    operationRef.current = false;

    const onStatus = (s: PlayerSnapshot) => {
      if (cancelled) return;
      setPositionMs(s.positionMs);
      if (s.durationMs) setNativeDuration(s.durationMs);
      setPlaying(s.playing);
    };
    const onFailure = () => {
      if (cancelled) return;
      setReady(false);
      setPlaying(false);
      setError(true);
    };

    void (async () => {
      try {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        if (cancelled) return;
        const player = createManagedPlayer(uri, { onStatus, onError: onFailure });
        active = player;
        if (!(await player.ready) || cancelled) return;
        playerRef.current = player;
        player.setRate(normalizePlaybackRate(rateRef.current));
        const initial = player.snapshot();
        if (initial) onStatus(initial);
        setReady(true);
      } catch {
        onFailure();
      }
    })();

    return () => {
      cancelled = true;
      if (playerRef.current === active) playerRef.current = null;
      active?.release();
    };
  }, [uri]);

  const perform = useCallback(async (action: (player: ManagedPlayer) => Promise<void> | void) => {
    const player = playerRef.current;
    if (!player || operationRef.current) return;
    operationRef.current = true;
    setBusy(true);
    try {
      await action(player);
    } catch {
      if (playerRef.current === player) {
        setError(true);
        setReady(false);
        setPlaying(false);
      }
    } finally {
      if (playerRef.current === player) {
        operationRef.current = false;
        setBusy(false);
      }
    }
  }, []);

  function togglePlay() {
    return perform(async (player) => {
      const status = player.snapshot();
      if (!status) throw new Error("Recording unavailable");
      if (status.playing) {
        player.pause();
        setPlaying(false);
        return;
      }
      if (status.finished || (status.durationMs != null && status.positionMs >= status.durationMs)) {
        await player.seekToMs(0);
      }
      player.play();
    });
  }

  function seekTo(position: number) {
    if (duration <= 0) return;
    return perform(async (player) => {
      const target = Math.max(0, Math.min(duration, position));
      await player.seekToMs(target);
      setPositionMs(target);
    });
  }

  function skip(deltaMs: number) {
    if (duration <= 0) return;
    return perform(async (player) => {
      const status = player.snapshot();
      if (!status) throw new Error("Recording unavailable");
      const target = Math.max(0, Math.min(duration, status.positionMs + deltaMs));
      await player.seekToMs(target);
      setPositionMs(target);
    });
  }

  function cycleRate() {
    const next = cyclePlaybackRate(rate);
    rateRef.current = next;
    setRate(next);
    void perform((player) => player.setRate(normalizePlaybackRate(next)));
  }

  const disabled = !ready || busy || error;

  return (
    <View style={{ gap: 12, paddingVertical: 8 }}>
      {caption ? <Text variant="secondary">{caption}</Text> : null}
      {error ? (
        <View style={{ gap: 10 }}>
          <ErrorNote>
            This recording could not be played. Your note is still saved on this device.
          </ErrorNote>
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <Text tone="emerald" style={{ fontWeight: "600", textAlign: "center" }}>
              Retry audio
            </Text>
          </Pressable>
        </View>
      ) : !ready ? (
        <View style={{ gap: 8 }}>
          <Skeleton height={12} width="60%" />
          <Skeleton height={48} />
        </View>
      ) : (
        <>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text variant="small" tone="goldText">
              {formatDurationShort(positionMs)}
            </Text>
            <Text variant="small">{formatDurationShort(duration)}</Text>
          </View>
          <Scrubber
            position={positionMs}
            duration={duration}
            onSeek={(p) => void seekTo(p)}
            label="Khutbah playback position"
          />
          <PlayerControls
            playing={playing}
            disabled={disabled}
            onToggle={() => void togglePlay()}
            onSkip={(sec) => void skip(sec * 1000)}
            rate={rate}
            onRate={cycleRate}
          />
          {markersMs?.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
              {markersMs.map((ms, i) => (
                <Pressable
                  key={`${ms}-${i}`}
                  accessibilityRole="button"
                  disabled={disabled || ms >= duration}
                  accessibilityLabel={`Go to marker ${i + 1}, ${formatDurationShort(ms)}`}
                  onPress={() => void seekTo(ms)}
                  style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: gutter / 2 }}
                >
                  <Text variant="action" tone="emerald">
                    {formatDurationShort(ms)}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}