import AsyncStorage from "@react-native-async-storage/async-storage";

// Consent and day counts must never carry over from a different destination.
export const usesPostHog = process.env.EXPO_PUBLIC_ANALYTICS_PROVIDER === "posthog";
const KEY = usesPostHog ? "deennotes.analytics.posthog.opt_in.v1" : "deennotes.analytics.opt_in.v1";
export const RETENTION_KEY = usesPostHog
  ? "deennotes.analytics.posthog.retention.v1"
  : "deennotes.analytics.retention_cohort.v2";
let pending: boolean | undefined;

/** Check again after awaiting storage in case the person just switched sharing off. */
export function allowCurrentCount(): boolean {
  return pending !== false;
}

export async function hasAnalyticsConsent(): Promise<boolean> {
  if (pending !== undefined) return pending;
  try {
    const allowed = (await AsyncStorage.getItem(KEY)) === "1";
    return pending ?? allowed;
  } catch {
    return false;
  }
}

export async function setAnalyticsConsent(allowed: boolean): Promise<void> {
  // Disable immediately, including while the storage write is in flight.
  pending = false;
  try {
    await AsyncStorage.setItem(KEY, allowed ? "1" : "0");
    if (!allowed) await AsyncStorage.removeItem(RETENTION_KEY);
    pending = allowed;
  } catch (error) {
    // Fail closed for this runtime. Never transmit on an unsuccessful opt-in.
    pending = false;
    throw error;
  }
}
