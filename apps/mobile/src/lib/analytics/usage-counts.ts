import { validateProductMetric, type ProductMetric } from "@shared/product-analytics";

import { CANONICAL_SITE_ORIGIN } from "../legal-urls";
import * as sentry from "../sentry/mobile";
import { allowCurrentCount, hasAnalyticsConsent, usesPostHog } from "./analytics-consent";

export function isProductAnalyticsConfigured(): boolean {
  if (!usesPostHog) return sentry.isProductAnalyticsConfigured();
  return !__DEV__ && process.env.EXPO_PUBLIC_PRODUCT_ANALYTICS === "true"
    && process.env.EXPO_PUBLIC_NEXT_ORIGIN?.trim().replace(/\/$/, "") === CANONICAL_SITE_ORIGIN;
}

/** Deliver a single sanitized count. Do not queue offline counts or try another service. */
export async function sendUsageCount(metric: ProductMetric): Promise<void> {
  if (!isProductAnalyticsConfigured()) return;
  const safe = validateProductMetric(metric.metric, metric.dimension);
  if (!safe || !(await hasAnalyticsConsent()) || !allowCurrentCount()) return;
  if (!usesPostHog) return sentry.sendProductMetric(safe);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    await fetch(`${CANONICAL_SITE_ORIGIN}/.netlify/functions/deennotes-count`, {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(safe),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
