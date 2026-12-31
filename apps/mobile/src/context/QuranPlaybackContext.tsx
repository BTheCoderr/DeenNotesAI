import { setAudioModeAsync } from "expo-audio";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, type AppStateStatus } from "react-native";

import { FALLBACK_MOBILE_RECITER_ID, FALLBACK_MOBILE_RECITER_NAME } from "../api/quran";
import { QuranMiniPlayerBar } from "../components/quran/QuranMiniPlayerBar";
import {
  logAppStateTransition,
  logAudioModeApplied,
  logPlaybackStatusTransition,
  logRuntimeEnvironmentOnce,
  logUnload,
} from "../lib/quran/quran-playback-diagnostics";
import { logProductEvent } from "../lib/analytics/mobile-product-events";
import {
  createManagedPlayer,
  type ManagedPlayer,
  type PlayerSnapshot,
} from "../lib/audio/managed-player";
import {
  claimPlayback,
  isKhutbahRecordingActive,
  registerPlaybackPause,
  registerQuranPlaybackStop,
} from "../lib/mobile-audio-coordinator";
import { readMobileQuranPrefs, writeMobileQuranPrefs } from "../lib/mobile-quran-prefs";
import { startRecitation } from "../lib/quran/start-recitation";
import { showToast } from "../lib/toast";
import {
  cyclePlaybackRate,
  cycleSleepTimer as nextSleepTimer,
  normalizePlaybackRate,
  normalizeRepeatMode,
  planAfterAyahFinished,
  type QuranPlaybackRate,
  type QuranRepeatMode,
  type QuranSleepTimerMinutes,
} from "../lib/quran/quran-playback-policy";
import {
  clearLastRecitation,
  readLastRecitation,
  writeLastRecitation,
  type LastRecitationPersisted,
} from "../lib/quran/last-recitation-storage";
import { readRecitersSnapshot } from "../lib/reciters-snapshot-storage";
import { setActivityFlag } from "../lib/purchases/activity-flags";

type PlayArgs = {
  surahId: number;
  ayah: number;
  verseCount: number;
  reciterId?: string;
  resumeFromStorage?: boolean;
  chapterTitle?: string;
};

const FRIENDLY_PLAYBACK_UNAVAILABLE =
  "This ayah did not load. Check your connection.";

const RECORDING_IN_PROGRESS = "Finish the khutbah recording before listening";

export type QuranPlaybackCtx = {
  reciterIdEffective: string;
  playVerse: (args: PlayArgs) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => Promise<void>;
  nextVerse: () => Promise<void>;
  prevVerse: () => Promise<void>;
  busy: boolean;
  playing: boolean;
  /** User-facing playback failure (bad URL / lost network buffer / load error). Cleared on new play/stop. */
  playbackError: string | null;
  clearPlaybackError: () => void;
  current: null | {
    surahId: number;
    ayah: number;
    verseCount: number;
    chapterTitle?: string;
    reciterLabel?: string;
  };
  /** True when the floating mini strip should reserve list space (playing / paused with an active track). */
  hasActiveMiniStrip: boolean;
  /** Hides the mini strip without stopping audio; does not clear saved last recitation. */
  dismissMiniStrip: () => void;
  lastRecitationHint: LastRecitationPersisted | null;
  reloadLastRecitation: () => Promise<void>;
  playbackRate: QuranPlaybackRate;
  repeatMode: QuranRepeatMode;
  setPlaybackRate: (rate: QuranPlaybackRate) => Promise<void>;
  cycleSpeed: () => void;
  setRepeatMode: (mode: QuranRepeatMode) => Promise<void>;
  retryPlayback: () => Promise<void>;
  positionMs: number;
  durationMs: number | null;
  seekToMs: (ms: number) => Promise<void>;
  playerExpanded: boolean;
  setPlayerExpanded: (open: boolean) => void;
  sleepMinutes: 0 | 15 | 30 | 45;
  cycleSleepTimer: () => void;
  switchReciter: (reciterId: string) => Promise<void>;
};

const Ctx = createContext<QuranPlaybackCtx | null>(null);

async function resolveReciterDisplayName(reciterId: string): Promise<string | undefined> {
  const snap = await readRecitersSnapshot();
  const row = snap?.items.find((r) => String(r.id) === reciterId);
  return row ? (row.reciterName ?? row.translatedName) : reciterId === FALLBACK_MOBILE_RECITER_ID ? FALLBACK_MOBILE_RECITER_NAME : undefined;
}

/**
 * Quran playback-only session: mic stays disabled, duck other audio on iOS, keep session alive for background playback.
 * Requires `UIBackgroundModes` includes `audio` (see app.config.ts / app.json).
 * Skipped while a khutbah is recording: switching to a playback-only mode stops the active recorder.
 */
async function applyQuranAudioSession(): Promise<void> {
  if (isKhutbahRecordingActive()) return;
  try {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: "duckOthers",
      shouldRouteThroughEarpiece: false,
    });
    logAudioModeApplied(true);
  } catch (e) {
    logAudioModeApplied(false, e);
    throw e;
  }
}

function useDebouncedPersist(
  current: QuranPlaybackCtx["current"],
  playing: boolean,
  busy: boolean,
  reciterId: string,
  getStatus: () => PlayerSnapshot | null,
) {
  const ref = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const tick = () => {
      const st = getStatus();
      if (!st || !current || st.positionMs <= 0) return;
      const pos = st.positionMs;
      const dur = st.durationMs ?? undefined;
      void writeLastRecitation({
        reciterId,
        surahId: current.surahId,
        ayah: current.ayah,
        positionMillis: pos,
        durationMillis: dur,
        updatedAt: Date.now(),
        verseCount: current.verseCount,
      });
    };
    if (!current || !playing) {
      if (ref.current) clearInterval(ref.current);
      ref.current = null;
      // Paused, by a tap or by a phone call: keep the exact place. While another ayah loads, the place is not this one.
      if (current && !busy) tick();
      return;
    }
    ref.current = setInterval(tick, 2600);
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") tick();
    });
    return () => {
      sub.remove();
      if (ref.current) clearInterval(ref.current);
    };
  }, [current, playing, busy, reciterId, getStatus]);
}

export function QuranPlaybackProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    logRuntimeEnvironmentOnce();
  }, []);

  const playerRef = useRef<ManagedPlayer | null>(null);
  /** Bumped by every play and stop, so a slow older request can tell it has been superseded. */
  const playRequestRef = useRef(0);
  const prevAppStateRef = useRef<AppStateStatus | null>(null);
  const prevPlayingLoggedRef = useRef<boolean | null>(null);
  const currentRef = useRef<QuranPlaybackCtx["current"]>(null);
  const reciterRef = useRef(FALLBACK_MOBILE_RECITER_ID);
  const playbackRateRef = useRef<QuranPlaybackRate>(1);
  const repeatModeRef = useRef<QuranRepeatMode>("off");
  const playVerseRef = useRef<(args: PlayArgs) => Promise<void>>(async () => {});
  const lastPlayArgsRef = useRef<PlayArgs | null>(null);
  const advancingRef = useRef(false);
  const [reciterIdEffective, setReciterIdEffective] = useState(FALLBACK_MOBILE_RECITER_ID);
  const [playbackRate, setPlaybackRateState] = useState<QuranPlaybackRate>(1);
  const [repeatMode, setRepeatModeState] = useState<QuranRepeatMode>("off");
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    setActivityFlag("audio", playing);
    return () => setActivityFlag("audio", false);
  }, [playing]);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [current, setCurrent] = useState<QuranPlaybackCtx["current"]>(null);
  const [miniStripDismissed, setMiniStripDismissed] = useState(false);
  const [lastHint, setLastHint] = useState<LastRecitationPersisted | null>(null);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [sleepMinutes, setSleepMinutes] = useState<QuranSleepTimerMinutes>(0);
  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  const reloadLastRecitation = useCallback(async () => {
    setLastHint(await readLastRecitation());
  }, []);

  const dismissMiniStrip = useCallback(() => {
    setMiniStripDismissed(true);
  }, []);

  useEffect(() => {
    void readLastRecitation().then(setLastHint);
    void readMobileQuranPrefs().then((p) => {
      const r = (p.reciterId?.trim() || FALLBACK_MOBILE_RECITER_ID) as string;
      reciterRef.current = r;
      setReciterIdEffective(r);
      const rate = normalizePlaybackRate(p.playbackRate);
      const repeat = normalizeRepeatMode(p.repeatMode);
      playbackRateRef.current = rate;
      repeatModeRef.current = repeat;
      setPlaybackRateState(rate);
      setRepeatModeState(repeat);
    });
  }, []);

  const clearPlaybackError = useCallback(() => {
    setPlaybackError(null);
  }, []);

  useEffect(() => {
    void applyQuranAudioSession().catch(() => {});
  }, []);

  useEffect(() => {
    prevAppStateRef.current = (AppState.currentState ?? null) as AppStateStatus | null;
    const onChange = (s: AppStateStatus) => {
      logAppStateTransition(prevAppStateRef.current, s);
      prevAppStateRef.current = s;
      if (s === "active") void applyQuranAudioSession().catch(() => {});
    };
    const sub = AppState.addEventListener("change", onChange);
    return () => sub.remove();
  }, []);

  const unload = useCallback(async (reason: string) => {
    logUnload(reason);
    playRequestRef.current += 1;
    const p = playerRef.current;
    playerRef.current = null;
    p?.release();
    setBusy(false);
  }, []);

  useEffect(
    () => () => {
      playRequestRef.current += 1;
      playerRef.current?.release();
      playerRef.current = null;
    },
    [],
  );

  const getStatusCb = useCallback(() => playerRef.current?.snapshot() ?? null, []);

  useDebouncedPersist(current, playing, busy, reciterIdEffective, getStatusCb);

  const handleAyahFinished = useCallback(async () => {
    const c = currentRef.current;
    if (!c || advancingRef.current) return;
    advancingRef.current = true;
    try {
      const plan = planAfterAyahFinished({
        ayah: c.ayah,
        verseCount: c.verseCount,
        repeatMode: repeatModeRef.current,
      });
      if (plan.action === "stop") {
        setPlaying(false);
        setCurrent(null);
        setPlayerExpanded(false);
        await unload("ayah_sequence_end");
        // The surah was heard to its end, so there is no place to come back to.
        await clearLastRecitation().catch(() => {});
        void reloadLastRecitation();
        return;
      }
      await playVerseRef.current({
        surahId: c.surahId,
        ayah: plan.ayah,
        verseCount: c.verseCount,
        chapterTitle: c.chapterTitle,
        reciterId: reciterRef.current,
      });
    } finally {
      advancingRef.current = false;
    }
  }, [reloadLastRecitation, unload]);

  /** Loads and starts `uri`. Resolves false when stopped or replaced before it finished loading. */
  const attachSound = useCallback(
    async (request: number, uri: string, resumeMs?: number): Promise<boolean> => {
      if (playRequestRef.current !== request) return false;
      logUnload("attachSound_replace");
      // Hold the previous player until the next one is playing, so the audio session
      // never closes between ayahs (iOS would suspend the app in the background).
      const previous = playerRef.current;
      playerRef.current = null;
      previous?.mute();
      previous?.pause();
      try {
        await applyQuranAudioSession();
        if (playRequestRef.current !== request) return false;
        prevPlayingLoggedRef.current = null;
        const player: ManagedPlayer = createManagedPlayer(uri, {
          updateIntervalMs: 750,
          keepSessionActive: true,
          onStatus: (st) => {
            if (playerRef.current !== player) return;
            setPlaying(st.playing);
            setPositionMs(st.positionMs);
            setDurationMs(st.durationMs);
            if (prevPlayingLoggedRef.current !== st.playing) {
              prevPlayingLoggedRef.current = st.playing;
              logPlaybackStatusTransition({
                phase: "transition",
                isPlaying: st.playing,
                positionMillis: st.positionMs,
                durationMillis: st.durationMs,
                shouldPlay: null,
              });
            }
          },
          onFinish: () => {
            if (playerRef.current === player) void handleAyahFinished();
          },
          onError: (message) => {
            if (playerRef.current !== player) return;
            playerRef.current = null;
            player.release();
            setPlaying(false);
            setPlaybackError(FRIENDLY_PLAYBACK_UNAVAILABLE);
            logPlaybackStatusTransition({ phase: "load_error", error: message });
          },
        });
        playerRef.current = player;
        try {
          if (!(await player.ready) || playerRef.current !== player) return false;
        } catch (e) {
          if (playerRef.current !== player) return false;
          throw e;
        }
        player.setRate(playbackRateRef.current);
        if (resumeMs && resumeMs > 500) await player.seekToMs(resumeMs);
        if (playerRef.current !== player) return false;
        player.play();
        return true;
      } finally {
        previous?.release();
      }
    },
    [handleAyahFinished],
  );

  const setPlaybackRate = useCallback(async (rate: QuranPlaybackRate) => {
    playbackRateRef.current = rate;
    setPlaybackRateState(rate);
    void writeMobileQuranPrefs({ playbackRate: rate });
    const p = playerRef.current;
    if (!p) return;
    try {
      if (p.snapshot()) p.setRate(rate);
    } catch {
      /* ignore */
    }
  }, []);

  const cycleSpeed = useCallback(() => {
    void setPlaybackRate(cyclePlaybackRate(playbackRateRef.current));
  }, [setPlaybackRate]);

  const setRepeatMode = useCallback(async (mode: QuranRepeatMode) => {
    repeatModeRef.current = mode;
    setRepeatModeState(mode);
    void writeMobileQuranPrefs({ repeatMode: mode });
  }, []);

  const stop = useCallback(async () => {
    // Stopping closes the player and keeps the place, so listening can go on from here another day.
    const at = playerRef.current?.snapshot();
    const track = currentRef.current;
    const kept = at && track && at.positionMs > 0
      ? { reciterId: reciterRef.current, surahId: track.surahId, ayah: track.ayah, positionMillis: at.positionMs, durationMillis: at.durationMs ?? undefined, updatedAt: Date.now(), verseCount: track.verseCount }
      : null;
    setPlaying(false);
    setCurrent(null);
    setMiniStripDismissed(false);
    setPlayerExpanded(false);
    setPositionMs(0);
    setDurationMs(null);
    clearPlaybackError();
    await unload("user_stop");
    if (kept) await writeLastRecitation(kept);
    void reloadLastRecitation();
  }, [unload, reloadLastRecitation, clearPlaybackError]);

  const stopRef = useRef(stop);
  useEffect(() => {
    stopRef.current = stop;
  }, [stop]);
  useEffect(() => {
    return registerQuranPlaybackStop(async () => {
      await stopRef.current();
    });
  }, []);

  const playVerse = useCallback(
    async (args: PlayArgs) => {
      if (!(await claimPlayback("quran"))) {
        showToast(RECORDING_IN_PROGRESS);
        return;
      }
      const request = ++playRequestRef.current;
      lastPlayArgsRef.current = args;
      setMiniStripDismissed(false);
      clearPlaybackError();
      const reciter = (args.reciterId?.trim() ||
        reciterRef.current ||
        FALLBACK_MOBILE_RECITER_ID) as string;
      reciterRef.current = reciter;
      setReciterIdEffective(reciter);
      setBusy(true);
      try {
        const livePrefs = await readMobileQuranPrefs();
        const rate = normalizePlaybackRate(livePrefs.playbackRate);
        const repeat = normalizeRepeatMode(livePrefs.repeatMode);
        playbackRateRef.current = rate;
        repeatModeRef.current = repeat;
        setPlaybackRateState(rate);
        setRepeatModeState(repeat);

        const reciterLabel =
          await resolveReciterDisplayName(reciter);

        let resumeMs: number | undefined;
        if (args.resumeFromStorage) {
          const last = await readLastRecitation();
          if (
            last &&
            last.surahId === args.surahId &&
            last.ayah === args.ayah &&
            last.reciterId === reciter
          ) {
            resumeMs = last.positionMillis;
          }
        }

        const track = {
          surahId: args.surahId,
          ayah: args.ayah,
          verseCount: args.verseCount,
          chapterTitle: args.chapterTitle,
          reciterLabel,
        };
        try {
          const started = await startRecitation({
            reciterId: reciter,
            surah: args.surahId,
            ayah: args.ayah,
            play: (uri) => attachSound(request, uri, resumeMs),
            stillWanted: () => playRequestRef.current === request,
            onSource: (playback_source) => logProductEvent("quran_listen_start", { playback_source }),
          });
          if (!started) return;
        } catch {
          if (playRequestRef.current !== request) return;
          await unload("playVerse_failed");
          // Keep the place, so the message shows and Retry or Play picks up at this ayah.
          setPlaybackError(FRIENDLY_PLAYBACK_UNAVAILABLE);
          setPlaying(false);
          setPositionMs(0);
          setDurationMs(null);
          setCurrent(track);
          return;
        }

        setCurrent(track);
        void writeLastRecitation({
          reciterId: reciter,
          surahId: args.surahId,
          ayah: args.ayah,
          positionMillis: resumeMs ?? 0,
          updatedAt: Date.now(),
          verseCount: args.verseCount,
        });
        void reloadLastRecitation();
      } finally {
        if (playRequestRef.current === request) setBusy(false);
      }
    },
    [attachSound, clearPlaybackError, reloadLastRecitation, unload],
  );

  useEffect(() => {
    playVerseRef.current = playVerse;
  }, [playVerse]);

  const retryPlayback = useCallback(async () => {
    const args = lastPlayArgsRef.current;
    if (!args) return;
    clearPlaybackError();
    await playVerse(args);
  }, [clearPlaybackError, playVerse]);

  const pause = useCallback(async () => {
    const p = playerRef.current;
    if (!p?.snapshot()) return;
    p.pause();
    setPlaying(false);
  }, []);

  const resume = useCallback(async () => {
    setMiniStripDismissed(false);
    clearPlaybackError();
    const p = playerRef.current;
    if (!p) {
      const c = currentRef.current;
      if (c)
        await playVerse({
          surahId: c.surahId,
          ayah: c.ayah,
          verseCount: c.verseCount,
          chapterTitle: c.chapterTitle,
          reciterId: reciterIdEffective,
          resumeFromStorage: true,
        });
      return;
    }
    if (!(await claimPlayback("quran"))) {
      showToast(RECORDING_IN_PROGRESS);
      return;
    }
    try {
      await applyQuranAudioSession();
      if (playerRef.current !== p) return;
      p.play();
    } catch {
      setPlaybackError(FRIENDLY_PLAYBACK_UNAVAILABLE);
    }
  }, [clearPlaybackError, playVerse, reciterIdEffective]);

  useEffect(() => registerPlaybackPause("quran", pause), [pause]);

  const nextVerse = useCallback(async () => {
    if (!current) return;
    if (current.ayah >= current.verseCount) return;
    await playVerse({
      surahId: current.surahId,
      ayah: current.ayah + 1,
      verseCount: current.verseCount,
      chapterTitle: current.chapterTitle,
    });
  }, [current, playVerse]);

  const prevVerse = useCallback(async () => {
    if (!current) return;
    if (current.ayah <= 1) return;
    await playVerse({
      surahId: current.surahId,
      ayah: current.ayah - 1,
      verseCount: current.verseCount,
      chapterTitle: current.chapterTitle,
    });
  }, [current, playVerse]);

  const seekToMs = useCallback(async (ms: number) => {
    const p = playerRef.current;
    if (!p) return;
    await p.seekToMs(ms);
    setPositionMs(ms);
  }, []);

  const cycleSleepTimer = useCallback(() => {
    setSleepMinutes((prev) => nextSleepTimer(prev));
  }, []);

  useEffect(() => {
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    sleepTimerRef.current = null;
    if (!sleepMinutes || !playing) return;
    sleepTimerRef.current = setTimeout(() => {
      void pause();
      setSleepMinutes(0);
    }, sleepMinutes * 60_000);
    return () => {
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    };
  }, [pause, playing, sleepMinutes]);

  const switchReciter = useCallback(async (reciterId: string) => {
    const c = currentRef.current;
    reciterRef.current = reciterId;
    setReciterIdEffective(reciterId);
    void writeMobileQuranPrefs({ reciterId });
    if (!c) return;
    if (!playerRef.current?.snapshot()?.playing) {
      // Paused: drop the old reciter's audio and stay quiet. Play loads this ayah in the new voice.
      await unload("reciter_changed");
      setPositionMs(0);
      setDurationMs(null);
      const reciterLabel = await resolveReciterDisplayName(reciterId);
      setCurrent((now) => (now ? { ...now, reciterLabel } : now));
      return;
    }
    await playVerse({
      surahId: c.surahId,
      ayah: c.ayah,
      verseCount: c.verseCount,
      chapterTitle: c.chapterTitle,
      reciterId,
    });
  }, [playVerse, unload]);

  const hasActiveMiniStrip = Boolean(current) && !miniStripDismissed;

  const value = useMemo<QuranPlaybackCtx>(
    () => ({
      reciterIdEffective,
      playVerse,
      pause,
      resume,
      stop,
      nextVerse,
      prevVerse,
      busy,
      playing,
      playbackError,
      clearPlaybackError,
      current,
      hasActiveMiniStrip,
      dismissMiniStrip,
      lastRecitationHint: lastHint,
      reloadLastRecitation,
      playbackRate,
      repeatMode,
      setPlaybackRate,
      cycleSpeed,
      setRepeatMode,
      retryPlayback,
      positionMs,
      durationMs,
      seekToMs,
      playerExpanded,
      setPlayerExpanded,
      sleepMinutes,
      cycleSleepTimer,
      switchReciter,
    }),
    [
      reciterIdEffective,
      playVerse,
      pause,
      resume,
      stop,
      nextVerse,
      prevVerse,
      busy,
      playing,
      playbackError,
      clearPlaybackError,
      current,
      hasActiveMiniStrip,
      dismissMiniStrip,
      lastHint,
      reloadLastRecitation,
      playbackRate,
      repeatMode,
      setPlaybackRate,
      cycleSpeed,
      setRepeatMode,
      retryPlayback,
      positionMs,
      durationMs,
      seekToMs,
      playerExpanded,
      setPlayerExpanded,
      sleepMinutes,
      cycleSleepTimer,
      switchReciter,
    ],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <QuranMiniPlayerBar {...value} />
    </Ctx.Provider>
  );
}

export function useQuranPlayback(): QuranPlaybackCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useQuranPlayback requires QuranPlaybackProvider");
  return v;
}

