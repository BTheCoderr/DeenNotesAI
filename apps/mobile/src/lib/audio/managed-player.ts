import { createAudioPlayer, type AudioStatus } from "expo-audio";

/**
 * Thin wrapper over expo-audio's imperative player:
 * - `ready` settles when the source loads, fails, times out, or the player is released
 *   (expo-audio reports all of these through status events, never by throwing).
 * - `release()` really stops playback; the native `remove()` alone only unregisters the player.
 * - Times are milliseconds, matching what the app stores.
 */
export type PlayerSnapshot = {
  positionMs: number;
  durationMs: number | null;
  playing: boolean;
  /** Reached the end and has not been played or seeked since. */
  finished: boolean;
};

export type ManagedPlayer = {
  /** `true` once loaded, `false` if released first. Rejects when the source cannot be loaded. */
  ready: Promise<boolean>;
  snapshot: () => PlayerSnapshot | null;
  play: () => void;
  pause: () => void;
  seekToMs: (ms: number) => Promise<void>;
  setRate: (rate: number) => void;
  /** Stops delivering callbacks without freeing the player. */
  mute: () => void;
  release: () => void;
};

type Options = {
  updateIntervalMs?: number;
  /** Keep the audio session open between tracks and while paused (needed for background sequences). */
  keepSessionActive?: boolean;
  loadTimeoutMs?: number;
  onStatus?: (status: PlayerSnapshot) => void;
  onFinish?: () => void;
  /** Failure after a successful load. Load failures reject `ready` instead. */
  onError?: (message: string) => void;
};

function toMs(seconds: number): number {
  return Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 0;
}

export function createManagedPlayer(uri: string, options: Options = {}): ManagedPlayer {
  const player = createAudioPlayer(
    { uri },
    {
      updateInterval: options.updateIntervalMs ?? 500,
      keepAudioSessionActive: options.keepSessionActive ?? false,
    },
  );

  let released = false;
  let muted = false;
  let loaded = false;
  let failed = false;
  let finished = false;
  let settle: { resolve: (ok: boolean) => void; reject: (e: Error) => void } | null = null;

  const ready = new Promise<boolean>((resolve, reject) => {
    settle = { resolve, reject };
  });
  const timer = setTimeout(() => fail("Audio took too long to load"), options.loadTimeoutMs ?? 30_000);

  function markLoaded() {
    if (loaded || failed || released) return;
    loaded = true;
    clearTimeout(timer);
    settle?.resolve(true);
  }

  function fail(message: string) {
    if (failed || released) return;
    failed = true;
    clearTimeout(timer);
    if (loaded) {
      if (!muted) options.onError?.(message);
    } else {
      settle?.reject(new Error(message));
    }
  }

  const subscription = player.addListener("playbackStatusUpdate", (status: AudioStatus) => {
    if (released || failed) return;
    if (status.error) {
      fail(status.error);
      return;
    }
    if (status.isLoaded) markLoaded();
    if (!loaded) return;

    const justFinished = status.didJustFinish && !finished;
    if (justFinished) finished = true;
    if (muted) return;
    options.onStatus?.({
      positionMs: toMs(status.currentTime),
      durationMs: toMs(status.duration) || null,
      playing: status.playing,
      finished,
    });
    if (justFinished) options.onFinish?.();
  });

  // The source may already be loaded before the listener is attached.
  if (player.isLoaded) markLoaded();

  return {
    ready,
    snapshot() {
      if (released || !loaded || failed) return null;
      return {
        positionMs: toMs(player.currentTime),
        durationMs: toMs(player.duration) || null,
        playing: player.playing,
        finished,
      };
    },
    play() {
      if (released) return;
      finished = false;
      player.play();
    },
    pause() {
      if (!released) player.pause();
    },
    async seekToMs(ms) {
      if (released) return;
      finished = false;
      await player.seekTo(Math.max(0, ms) / 1000, 0, 0);
    },
    setRate(rate) {
      if (released) return;
      player.shouldCorrectPitch = true;
      player.setPlaybackRate(rate);
    },
    mute() {
      muted = true;
    },
    release() {
      if (released) return;
      released = true;
      clearTimeout(timer);
      if (!loaded && !failed) settle?.resolve(false);
      for (const step of [
        () => subscription.remove(),
        () => player.pause(),
        () => player.remove(),
        () => player.release(),
      ]) {
        try {
          step();
        } catch {
          /* already torn down natively */
        }
      }
    },
  };
}
