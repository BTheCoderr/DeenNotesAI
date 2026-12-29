/** Shared hooks so Quran playback and khutbah recording never fight over the audio session. */

let stopQuranPlayback: (() => Promise<void>) | null = null;
let khutbahRecordingActive = false;

export function registerQuranPlaybackStop(fn: () => Promise<void>): () => void {
  stopQuranPlayback = fn;
  return () => {
    if (stopQuranPlayback === fn) stopQuranPlayback = null;
  };
}

export type PlaybackSource = "quran" | "khutbah";
const pausers: Record<PlaybackSource, (() => Promise<void> | void) | null> = { quran: null, khutbah: null };

/** Each player registers how to pause it, so starting one quiets the other. */
export function registerPlaybackPause(source: PlaybackSource, pause: () => Promise<void> | void): () => void {
  pausers[source] = pause;
  return () => {
    if (pausers[source] === pause) pausers[source] = null;
  };
}

/**
 * Called just before a player starts. Returns false while a khutbah is being recorded, because
 * playing then would stop the recorder. Otherwise the other player is paused first.
 */
export async function claimPlayback(source: PlaybackSource): Promise<boolean> {
  if (khutbahRecordingActive) return false;
  await pausers[source === "quran" ? "khutbah" : "quran"]?.();
  return !khutbahRecordingActive;
}

/** Silences everything that plays, so a recording never picks it up. */
export async function pauseQuranForKhutbahRecording(): Promise<void> {
  await pausers.khutbah?.();
  if (stopQuranPlayback) await stopQuranPlayback();
}

export function setKhutbahRecordingActive(active: boolean): void {
  khutbahRecordingActive = active;
}

export function isKhutbahRecordingActive(): boolean {
  return khutbahRecordingActive;
}