import type { PresentationContext } from "./presentation-policy";

const flags = {
  reading: false,
  audio: false,
  recording: false,
  prayerOrQibla: false,
  composing: false,
};

export function setActivityFlag(key: keyof typeof flags, value: boolean): void {
  flags[key] = value;
}

export function readActivityFlags(): Pick<PresentationContext, "reading" | "audio" | "recording" | "prayerOrQibla" | "composing"> {
  return { ...flags };
}
