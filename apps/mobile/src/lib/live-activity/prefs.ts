import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "../owner-scope";

export type LiveActivityPrefs = {
  version: 1;
  iftar: boolean;
  fajr: boolean;
  nextPrayer: boolean;
};

export const DEFAULT_LIVE_ACTIVITY_PREFS: LiveActivityPrefs = {
  version: 1,
  iftar: false,
  fajr: false,
  nextPrayer: false,
};

const BASE = "deennotes.mobile.live-activity.v1";

export function normalizeLiveActivityPrefs(input: unknown): LiveActivityPrefs {
  if (!input || typeof input !== "object") return { ...DEFAULT_LIVE_ACTIVITY_PREFS };
  const row = input as Record<string, unknown>;
  if (row.version !== 1) return { ...DEFAULT_LIVE_ACTIVITY_PREFS };
  return {
    version: 1,
    iftar: row.iftar === true,
    fajr: row.fajr === true,
    nextPrayer: row.nextPrayer === true,
  };
}

export async function readLiveActivityPrefs(owner: string | null): Promise<LiveActivityPrefs> {
  try {
    const raw = await AsyncStorage.getItem(scopedStorageKey(BASE, owner));
    return raw ? normalizeLiveActivityPrefs(JSON.parse(raw)) : { ...DEFAULT_LIVE_ACTIVITY_PREFS };
  } catch {
    return { ...DEFAULT_LIVE_ACTIVITY_PREFS };
  }
}

export async function writeLiveActivityPrefs(owner: string | null, prefs: LiveActivityPrefs): Promise<void> {
  await AsyncStorage.setItem(scopedStorageKey(BASE, owner), JSON.stringify(normalizeLiveActivityPrefs(prefs)));
}
