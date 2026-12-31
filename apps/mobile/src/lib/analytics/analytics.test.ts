import { beforeEach, describe, expect, it, vi } from "vitest";

const phone = vi.hoisted(() => ({ data: new Map<string, string>() }));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: async (k: string) => phone.data.get(k) ?? null, setItem: async (k: string, v: string) => void phone.data.set(k, v), removeItem: async (k: string) => void phone.data.delete(k) },
}));
const sent = vi.hoisted(() => ({ rows: [] as unknown[], on: true }));
vi.mock("../sentry/mobile", () => ({ isProductAnalyticsConfigured: () => sent.on, sendProductMetric: (row: unknown) => void sent.rows.push(row) }));
vi.mock("../purchases/expo-extra", () => ({ getPremiumEntitlementId: () => "x" }));

import { scrubBreadcrumb, scrubText } from "@shared/scrub-diagnostics";
import { toProductMetric, validateProductMetric } from "@shared/product-analytics";

import { setAnalyticsConsent } from "./analytics-consent";
import { logProductEvent, logProductEventOnce } from "./mobile-product-events";
import { maybeLogRetentionDailyOpen } from "./retention-daily";

const settle = () => new Promise((done) => setTimeout(done, 5));
beforeEach(async () => {
  phone.data.clear();
  sent.rows = [];
  sent.on = true;
  await setAnalyticsConsent(false);
});

describe("usage counts", () => {
  it("sends nothing without a yes, and stops at once when it is taken back", async () => {
    logProductEvent("journey_started");
    await settle();
    expect(sent.rows).toEqual([]);
    await setAnalyticsConsent(true);
    logProductEvent("journey_started");
    await settle();
    expect(sent.rows).toHaveLength(1);
    const off = setAnalyticsConsent(false);
    logProductEvent("journey_completed");
    await maybeLogRetentionDailyOpen();
    await off;
    await settle();
    expect(sent.rows).toHaveLength(1);
  });
  it("sends nothing in a build where counts are off", async () => {
    await setAnalyticsConsent(true);
    sent.on = false;
    logProductEvent("journey_started");
    await settle();
    expect(sent.rows).toEqual([]);
  });
  it("counts a page view and a daily opening once", async () => {
    await setAnalyticsConsent(true);
    for (let i = 0; i < 3; i++) logProductEventOnce("journey_viewed", "a");
    await maybeLogRetentionDailyOpen();
    await maybeLogRetentionDailyOpen();
    await settle();
    expect(sent.rows).toEqual(expect.arrayContaining([{ metric: "journey_viewed" }, { metric: "daily_open", dimension: "0" }]));
    expect(sent.rows).toHaveLength(2);
  });
  it("has no room for a title, theme, ayah or link", () => {
    for (const name of ["journey_viewed", "journey_started", "journey_completed", "collection_created", "deep_link_success", "deep_link_failure", "journey_resumed", "share_completed", "reminder_enabled"]) {
      expect(toProductMetric(name, { slug: "7-days-of-quran", theme: "Mercy", verse: "18:10", url: "deennotes://events/x" })).toEqual({ metric: name });
      expect(validateProductMetric(name, "7-days-of-quran")).toBeNull();
    }
  });
});

describe("error reports", () => {
  it("lose every address, page and spoken line", () => {
    const network = scrubBreadcrumb({ category: "xhr", message: "GET /api/quran/verse/18:10", data: { url: "https://x.app/api/prayer/today?latitude=40.71234&longitude=-74.00612", method: "GET", status_code: 500 } });
    expect(network).toEqual({ category: "xhr", data: { method: "GET", status_code: 500 } });
    expect(scrubBreadcrumb({ category: "navigation", data: { from: "/(tabs)", to: "/events/7-days-of-quran" } })).toEqual({ category: "navigation" });
    expect(scrubBreadcrumb({ category: "console", message: "playing 18:10" })).toBeNull();
    expect(scrubText("Failed https://x.app/api/quran/verse/18:10 near 40.71234")).toBe("Failed [address] near [number]");
  });
});
