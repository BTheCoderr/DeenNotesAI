/** Shared hooks so Quran playback and khutbah recording never fight over the audio session. */

let stopQuranPlayback: (() => Promise<void>) | null = null;
let khutbahRecordingActive = false;

export function registerQuranPlaybackStop(fn: () => Promise<void>): () => void {
  stopQuranPlayback = fn;
  return () => {
    if (stopQuranPlayback === fn) stopQuranPlayback = null;
  };
}

export async function pauseQuranForKhutbahRecording(): Promise<void> {
  if (stopQuranPlayback) await stopQuranPlayback();
}

export function setKhutbahRecordingActive(active: boolean): void {
  khutbahRecordingActive = active;
}

export function isKhutbahRecordingActive(): boolean {
  return khutbahRecordingActive;
}