import AsyncStorage from "@react-native-async-storage/async-storage";
import { civilDayIndex, retentionAge } from "@shared/product-analytics";
import { logProductEvent } from "./mobile-product-events";
import { hasAnalyticsConsent, RETENTION_KEY } from "./analytics-consent";
import { isProductAnalyticsConfigured } from "../sentry/mobile";

let running = false;

/** Count consenting installations once per local day. No device ID or religious content. */
export async function maybeLogRetentionDailyOpen(): Promise<void> {
  if (running || !isProductAnalyticsConfigured()) return;
  running = true;
  try {
    if (!(await hasAnalyticsConsent())) return;
    const today = civilDayIndex(new Date());
    const raw = await AsyncStorage.getItem(RETENTION_KEY);
    const old = raw ? JSON.parse(raw) as { first: number; last: number } : null;
    if (old && (!Number.isInteger(old.last) || old.last >= today)) return;
    const first = old?.first ?? today;
    const age = retentionAge(first, today);
    if (age === null || !(await hasAnalyticsConsent())) return;
    await AsyncStorage.setItem(RETENTION_KEY, JSON.stringify({ first, last: today }));
    logProductEvent("retention_session", { day_age: age });
  } catch {
    // No fallback transmission if storage fails: avoid inflated counts.
  } finally {
    running = false;
  }
}
