import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const phone = vi.hoisted(() => new Map<string, string>());
const legacy = vi.hoisted(() => vi.fn());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (k: string) => phone.get(k) ?? null,
    setItem: async (k: string, v: string) => void phone.set(k, v),
    removeItem: async (k: string) => void phone.delete(k),
  },
}));
vi.mock("../sentry/mobile", () => ({ isProductAnalyticsConfigured: () => false, sendProductMetric: legacy }));
vi.mock("../purchases/expo-extra", () => ({ getPremiumEntitlementId: () => "test" }));

const post = vi.fn(async (_url: string, _options: RequestInit) => new Response(null, { status: 204 }));
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  phone.clear();
  vi.stubGlobal("fetch", post);
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_PRODUCT_ANALYTICS", "true");
  vi.stubEnv("EXPO_PUBLIC_ANALYTICS_PROVIDER", "posthog");
  vi.stubEnv("EXPO_PUBLIC_NEXT_ORIGIN", "https://deennotesai.netlify.app");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("opted in mobile counts", () => {
  it("requires a new choice, even when an older build shared counts with Sentry", async () => {
    phone.set("deennotes.analytics.opt_in.v1", "1");
    const { setAnalyticsConsent } = await import("./analytics-consent");
    const { sendUsageCount } = await import("./usage-counts");
    await sendUsageCount({ metric: "activated" });
    expect(post).not.toHaveBeenCalled();
    await setAnalyticsConsent(true);
    await sendUsageCount({ metric: "activated", ...{ text: "private", userId: "private" } });
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("https://deennotesai.netlify.app/.netlify/functions/deennotes-count",
      expect.objectContaining({
        method: "POST", credentials: "omit", redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metric: "activated" }),
      }));
    expect(legacy).not.toHaveBeenCalled();
    const pending = sendUsageCount({ metric: "activated" });
    const off = setAnalyticsConsent(false);
    await Promise.all([pending, off]);
    await sendUsageCount({ metric: "activated" });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("keeps the daily count local until consent and prevents repeat opens", async () => {
    const { setAnalyticsConsent } = await import("./analytics-consent");
    const { maybeLogRetentionDailyOpen } = await import("./retention-daily");
    await maybeLogRetentionDailyOpen();
    expect(post).not.toHaveBeenCalled();
    await setAnalyticsConsent(true);
    await maybeLogRetentionDailyOpen();
    await maybeLogRetentionDailyOpen();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][1].body).toBe(JSON.stringify({ metric: "daily_open", dimension: "0" }));
    await setAnalyticsConsent(false);
    await maybeLogRetentionDailyOpen();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("refuses development builds, disabled builds and other origins", async () => {
    const { setAnalyticsConsent } = await import("./analytics-consent");
    const { sendUsageCount } = await import("./usage-counts");
    await setAnalyticsConsent(true);
    vi.stubGlobal("__DEV__", true);
    await sendUsageCount({ metric: "activated" });
    vi.stubGlobal("__DEV__", false);
    vi.stubEnv("EXPO_PUBLIC_PRODUCT_ANALYTICS", "false");
    await sendUsageCount({ metric: "activated" });
    vi.stubEnv("EXPO_PUBLIC_PRODUCT_ANALYTICS", "true");
    vi.stubEnv("EXPO_PUBLIC_NEXT_ORIGIN", "https://other.invalid");
    await sendUsageCount({ metric: "activated" });
    expect(post).not.toHaveBeenCalled();
  });

  it("drops unsupported data, and does not retry through Sentry on failure", async () => {
    const { setAnalyticsConsent } = await import("./analytics-consent");
    const { sendUsageCount } = await import("./usage-counts");
    await setAnalyticsConsent(true);
    await sendUsageCount({ metric: "quran_listen_start" });
    await sendUsageCount({ metric: "journey_started", dimension: "private" });
    expect(post).not.toHaveBeenCalled();
    post.mockRejectedValueOnce(new Error("offline"));
    const { logProductEvent } = await import("./mobile-product-events");
    logProductEvent("journey_started", { slug: "private", note: "private" });
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][1].body).toBe(JSON.stringify({ metric: "journey_started" }));
    expect(legacy).not.toHaveBeenCalled();
  });
});
