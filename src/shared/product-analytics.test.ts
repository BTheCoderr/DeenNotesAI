import { describe, expect, it } from "vitest";
import { civilDayIndex, retentionAge, toProductMetric, validateProductMetric } from "./product-analytics";

describe("aggregate product analytics schema", () => {
  it("discards arbitrary and devotional attributes", () => {
    expect(toProductMetric("first_reflection_saved", { text: "private", user_id: "123" })).toEqual({ metric: "activated" });
    expect(toProductMetric("paywall_shown", { reason: "khutbah", location: "private" })).toEqual({ metric: "premium_prompt_requested" });
    expect(toProductMetric("quran_listen_start", { surah: 1 })).toBeNull();
    expect(toProductMetric("trial_started")).toBeNull();
    expect(toProductMetric("__proto__")).toBeNull();
  });
  it("distinguishes skipping from completion", () => {
    expect(toProductMetric("onboarding_skipped")).toEqual({ metric: "onboarding_skipped" });
    expect(toProductMetric("onboarding_completed")).toEqual({ metric: "onboarding_completed" });
  });
  it("accepts only six numeric step values", () => {
    for (let step = 1; step <= 6; step++) expect(toProductMetric("onboarding_step_view", { step })).toEqual({ metric: "onboarding_step_view", dimension: String(step) });
    for (const step of [0, 7, 1.1, "1", "private"]) expect(toProductMetric("onboarding_step_view", { step })).toBeNull();
  });
  it("rejects unexpected transport metrics or dimensions", () => {
    expect(validateProductMetric("activated", "private")).toBeNull();
    expect(validateProductMetric("unknown", undefined)).toBeNull();
    expect(validateProductMetric("premium_outcome", "private")).toBeNull();
    expect(validateProductMetric("premium_outcome", "cancelled")).toEqual({ metric: "premium_outcome", dimension: "cancelled" });
    expect(validateProductMetric("daily_open", "31")).toBeNull();
    expect(validateProductMetric("daily_open", "7")).toEqual({ metric: "daily_open", dimension: "7" });
  });
  it("computes calendar age without elapsed-hour DST assumptions", () => {
    const first = civilDayIndex(new Date(2026, 2, 7, 23, 55));
    expect(retentionAge(first, civilDayIndex(new Date(2026, 2, 8, 0, 5)))).toBe(1);
    expect(retentionAge(first, first + 7)).toBe(7);
    expect(retentionAge(first, first + 31)).toBe("later");
    expect(retentionAge(first, first - 1)).toBeNull();
    expect(retentionAge(NaN, first)).toBeNull();
  });
});
