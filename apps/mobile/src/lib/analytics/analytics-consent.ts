import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "deennotes.analytics.opt_in.v1";
export const RETENTION_KEY = "deennotes.analytics.retention_cohort.v2";
let pending: boolean | undefined;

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
