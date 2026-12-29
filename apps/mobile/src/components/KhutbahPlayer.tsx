import { setAudioModeAsync } from "expo-audio";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { View } from "react-native";

import { PlayerControls, Scrubber } from "../design-system/Khutbah";
import { Button } from "../design-system/Button";
import { ErrorNote, Skeleton } from "../design-system/Status";
import { Text } from "../design-system/Text";
import {
  createManagedPlayer,
  type ManagedPlayer,
  type PlayerSnapshot,
} from "../lib/audio/managed-player";
import { formatDurationShort } from "../lib/khutbah-compose";
import { claimPlayback, isKhutbahRecordingActive, registerPlaybackPause } from "../lib/mobile-audio-coordinator";
import {
  cyclePlaybackRate,
  normalizePlaybackRate,
  type QuranPlaybackRate,
} from "../lib/quran/quran-playback-policy";

type Props = {
  uri: string;
  durationMillis: number;
  caption?: string;
  /** Adds the flag button. Receives the current position. */
  onMark?: (positionMs: number) => void;
  ref?: Ref<KhutbahPlayerHandle>;
};

/** Lets a marker jump to its moment and play from there. */
export type KhutbahPlayerHandle = { playFrom: (ms: number) => void };

export function KhutbahPlayer(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return <KhutbahPlayerSession key={`${props.uri}:${attempt}`} {...props} onRetry={() => setAttempt((v) => v + 1)} />;
}

function KhutbahPlayerSession({ uri, durationMillis, caption, onMark, ref, onRetry }: Props & { onRetry: () => void }) {
  const playerRef = useRef<ManagedPlayer | null>(null);
  const [positionMs, setPositionMs] = useState(0);
  const [nativeDuration, setNativeDuration] = useState<number | null>(null);
  const duration = nativeDuration ?? durationMillis;
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [blocked, setBlocked] = useState(false);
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

  // Quran recitation or a new recording can quiet this player at any time.
  useEffect(
    () =>
      registerPlaybackPause("khutbah", () => {
        playerRef.current?.pause();
        setPlaying(false);
      }),
    [],
  );

  /** Plays only when nothing is being recorded, and pauses the Quran first. */
  const begin = useCallback(async (player: ManagedPlayer) => {
    if (!(await claimPlayback("khutbah"))) {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: "doNotMix" });
    if (playerRef.current !== player || isKhutbahRecordingActive()) return;
    player.play();
  }, []);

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
      await begin(player);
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

  function playFrom(ms: number) {
    void perform(async (player) => {
      const target = Math.max(0, Math.min(duration, ms));
      await player.seekToMs(target);
      setPositionMs(target);
      if (!player.snapshot()?.playing) await begin(player);
    });
  }

  useImperativeHandle(ref, () => ({ playFrom }));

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
    <View>
      {caption ? <Text variant="secondary">{caption}</Text> : null}
      {error ? (
        <>
          <ErrorNote>The audio could not be opened. Your title, markers and notes are still here.</ErrorNote>
          <Button kind="quiet" label="Try again" onPress={onRetry} style={{ marginTop: 12, marginBottom: 18 }} />
        </>
      ) : !ready ? (
        <View accessible accessibilityRole="progressbar" accessibilityLabel="Opening the recording" style={{ gap: 12, paddingTop: 24, paddingBottom: 22 }}>
          <Skeleton height={6} />
          <Skeleton height={68} />
        </View>
      ) : (
        <>
          <View style={{ height: 14 }} />
          <Scrubber position={positionMs} duration={duration} onSeek={(p) => void seekTo(p)} label="Position" />
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text variant="small">{formatDurationShort(positionMs)}</Text>
            <Text variant="small">{formatDurationShort(duration)}</Text>
          </View>
          <PlayerControls
            playing={playing}
            disabled={disabled}
            onToggle={() => void togglePlay()}
            onSkip={(sec) => void skip(sec * 1000)}
            rate={rate}
            onRate={cycleRate}
            onMark={onMark ? () => onMark(positionMs) : undefined}
          />
          {blocked ? <ErrorNote>Finish the recording in progress before you listen.</ErrorNote> : null}
        </>
      )}
    </View>
  );
}
