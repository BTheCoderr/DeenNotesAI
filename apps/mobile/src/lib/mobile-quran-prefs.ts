import AsyncStorage from "@react-native-async-storage/async-storage";

import type {
  QuranPreferenceContract,
  ReflectionLanguageCode,
} from "../contracts/quran-preferences";
import {
  normalizePlaybackRate,
  normalizeRepeatMode,
} from "./quran/quran-playback-policy";

const KEY = "deennotes.mobile.quran.prefs.v1";

export const DEFAULT_TRANSLATION_ID = 20;

const defaultPrefs: QuranPreferenceContract = {
  language: "en",
  translationId: DEFAULT_TRANSLATION_ID,
  offlineIntent: "none",
  immersiveReading: false,
  audioWifiOnly: false,
  audioMaxCacheMb: 200,
  autoDownloadContinueSurah: false,
  audioQuality: "default",
  playbackRate: 1,
  repeatMode: "off",
};

function clampCacheMb(n: number): number {
  if (!Number.isFinite(n)) return defaultPrefs.audioMaxCacheMb!;
  return Math.min(800, Math.max(32, Math.round(n)));
}

export async function readMobileQuranPrefs(): Promise<QuranPreferenceContract> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return { ...defaultPrefs };
    const o = JSON.parse(raw) as Partial<QuranPreferenceContract>;
    const audioQuality =
      o.audioQuality === "high" || o.audioQuality === "default"
        ? o.audioQuality
        : defaultPrefs.audioQuality;
    return {
      ...defaultPrefs,
      ...o,
      language:
        o.language && typeof o.language === "string"
          ? (o.language as ReflectionLanguageCode)
          : defaultPrefs.language,
      translationId:
        typeof o.translationId === "number" && Number.isInteger(o.translationId) && o.translationId > 0
          ? o.translationId
          : DEFAULT_TRANSLATION_ID,
      offlineIntent: o.offlineIntent ?? defaultPrefs.offlineIntent,
      immersiveReading: Boolean(o.immersiveReading),
      simpleArabic: Boolean(o.simpleArabic),
      audioWifiOnly: typeof o.audioWifiOnly === "boolean" ? o.audioWifiOnly : defaultPrefs.audioWifiOnly,
      audioMaxCacheMb:
        typeof o.audioMaxCacheMb === "number"
          ? clampCacheMb(o.audioMaxCacheMb)
          : defaultPrefs.audioMaxCacheMb,
      autoDownloadContinueSurah:
        typeof o.autoDownloadContinueSurah === "boolean"
          ? o.autoDownloadContinueSurah
          : defaultPrefs.autoDownloadContinueSurah,
      audioQuality,
      playbackRate: normalizePlaybackRate(o.playbackRate),
      repeatMode: normalizeRepeatMode(o.repeatMode),
    };
  } catch {
    return { ...defaultPrefs };
  }
}

export async function writeMobileQuranPrefs(
  next: Partial<QuranPreferenceContract>,
): Promise<void> {
  const prev = await readMobileQuranPrefs();
  const merged: QuranPreferenceContract = { ...prev, ...next };
  await AsyncStorage.setItem(KEY, JSON.stringify(merged));
}
