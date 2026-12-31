import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  STORAGE_FREE_AI_USAGE,
  STORAGE_PREMIUM_ENTITLEMENT_CACHE,
  STORAGE_TRIGGER_PAYWALL_AFTER_ONBOARD,
} from "../../contracts/premium";

/** After this long without an answer from the store, what the phone remembers no longer counts. */
const TRUSTED_MS = 14 * 24 * 60 * 60 * 1000;

/** Null when nothing is remembered for this account. An earlier version did not say whose it was, so that is not used. */
export async function readPremiumCache(owner: string | null, nowMs = Date.now()): Promise<boolean | null> {
  try {
    const row = JSON.parse((await AsyncStorage.getItem(STORAGE_PREMIUM_ENTITLEMENT_CACHE)) ?? "null");
    if (typeof row?.active !== "boolean" || typeof row.updatedAtEpochMs !== "number") return null;
    if (row.owner !== (owner ?? "guest")) return null;
    const age = nowMs - row.updatedAtEpochMs;
    return age >= 0 && age < TRUSTED_MS ? row.active : null;
  } catch {
    return null;
  }
}

export async function writePremiumCache(owner: string | null, active: boolean, nowMs = Date.now()): Promise<void> {
  await AsyncStorage.setItem(STORAGE_PREMIUM_ENTITLEMENT_CACHE, JSON.stringify({ owner: owner ?? "guest", active, updatedAtEpochMs: nowMs }));
}

export async function readFreeAiGenerationCount(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_FREE_AI_USAGE);
    const n = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

export async function incrementFreeAiGenerationCount(): Promise<number> {
  const cur = await readFreeAiGenerationCount();
  const next = cur + 1;
  await AsyncStorage.setItem(STORAGE_FREE_AI_USAGE, String(next));
  return next;
}

/** Mark that we should softly prompt DeenNotes Plus shortly after onboarding. */
export async function setPaywallTriggerAfterOnboarding(): Promise<void> {
  await AsyncStorage.setItem(STORAGE_TRIGGER_PAYWALL_AFTER_ONBOARD, "1");
}

export async function consumePaywallTriggerAfterOnboarding(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(STORAGE_TRIGGER_PAYWALL_AFTER_ONBOARD);
  if (raw !== "1") return false;
  await AsyncStorage.removeItem(STORAGE_TRIGGER_PAYWALL_AFTER_ONBOARD);
  return true;
}
