import type { CustomerInfo } from "react-native-purchases";

import { getPremiumEntitlementId } from "../purchases/expo-extra";
import { isProductAnalyticsConfigured, sendProductMetric } from "../sentry/mobile";
import { toProductMetric } from "@shared/product-analytics";
import { hasAnalyticsConsent } from "./analytics-consent";

/**
 * Lightweight, non-invasive product signals. No religious text, reflections, or drafts.
 * Opt-in standalone aggregate counts, disabled unless the build explicitly enables them.
 */
export type ProductEventName =
  | "onboarding_started"
  | "journey_viewed"
  | "journey_started"
  | "journey_resumed"
  | "journey_completed"
  | "collection_created"
  | "reminder_enabled"
  | "share_completed"
  | "deep_link_success"
  | "deep_link_failure"
  | "storage_failed"
  | "onboarding_completed"
  | "onboarding_step_view"
  | "onboarding_skipped"
  | "first_reflection_saved"
  | "paywall_shown"
  | "paywall_viewed"
  | "paywall_dismissed"
  | "paywall_trigger"
  | "paywall_rc_outcome"
  | "subscription_plan_selected"
  | "purchase_attempt"
  | "purchase_started"
  | "purchase_success"
  | "purchase_completed"
  | "purchase_cancelled"
  | "purchase_failed"
  | "restore_attempt"
  | "restore_success"
  | "restore_completed"
  | "restore_failed"
  | "trial_started"
  | "retention_session"
  | "quran_listen_start";

type SafeAttr = string | number | boolean;

export function logProductEvent(event: ProductEventName, data?: Record<string, SafeAttr>): void {
  const metric = toProductMetric(event, data);
  if (!metric || !isProductAnalyticsConfigured()) return;
  void hasAnalyticsConsent().then((allowed) => {
    if (allowed) sendProductMetric(metric);
  }).catch(() => {});
}

const once = new Set<string>();
/** Once each time the app is opened. `key` stays on the phone and is only used to tell repeats apart. */
export function logProductEventOnce(event: ProductEventName, key = ""): void {
  const id = `${event}:${key}`;
  if (once.has(id)) return;
  void hasAnalyticsConsent().then((allowed) => {
    if (!allowed || once.has(id)) return;
    once.add(id);
    logProductEvent(event);
  }).catch(() => {});
}

/** After RevenueCat identifies an active entitlement; never logs user ids. */
export function logTrialSignalsFromCustomerInfo(
  customerInfo: CustomerInfo | null,
  productIdFallback?: string | null,
): void {
  if (!customerInfo) return;
  const id = getPremiumEntitlementId();
  const e = customerInfo.entitlements.active[id];
  const ptRaw = typeof e?.periodType === "string" ? e.periodType : "";
  const trialish = ptRaw === "TRIAL" || ptRaw === "INTRO";
  const productId = (e?.productIdentifier || productIdFallback || "").slice(0, 120);
  if (trialish) {
    logProductEvent("trial_started", {
      period_type: ptRaw.slice(0, 24),
      product_id_present: Boolean(productId),
    });
  }
}
