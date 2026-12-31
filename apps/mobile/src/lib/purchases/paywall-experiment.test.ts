import { describe, expect, it, vi } from "vitest";

import { benefitsFor, createImpressionTracker, offeringToShow, paywallVariant, STANDARD, startingPlan } from "./paywall-experiment";

describe("startingPlan", () => {
  it("starts on Monthly only for the B side", () => {
    expect(startingPlan("dn11_selection_b")).toBe("monthly");
  });

  it.each(["dn11_selection_a", "default", "dn11_something_else", "", null, undefined])("starts on Yearly for %s", (id) => {
    expect(startingPlan(id)).toBe("annual");
  });
});

describe("createImpressionTracker", () => {
  const offering = { identifier: "dn11_selection_b" };

  it("reports one opening once, with the offering shown", () => {
    const send = vi.fn(async () => {});
    const tracker = createImpressionTracker(send);
    tracker.shown(offering, false);
    tracker.shown(offering, false);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(offering);
  });

  it("reports again after the screen is closed and reopened", () => {
    const send = vi.fn(async () => {});
    const tracker = createImpressionTracker(send);
    tracker.shown(offering, false);
    tracker.closed();
    tracker.shown(offering, false);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("does not report to Plus members or before plans load", () => {
    const send = vi.fn(async () => {});
    const tracker = createImpressionTracker(send);
    tracker.shown(null, false);
    tracker.shown(offering, true);
    expect(send).not.toHaveBeenCalled();
    tracker.shown(offering, false);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("ignores failures and does not retry within the same opening", async () => {
    const rejects = vi.fn(async () => Promise.reject(new Error("offline")));
    const tracker = createImpressionTracker(rejects);
    expect(() => tracker.shown(offering, false)).not.toThrow();
    await Promise.resolve();
    tracker.shown(offering, false);
    expect(rejects).toHaveBeenCalledTimes(1);

    const throws = createImpressionTracker(() => {
      throw new Error("missing native module");
    });
    expect(() => throws.shown(offering, false)).not.toThrow();
  });
});

describe("the ten 1.1 offerings", () => {
  const ids = ["design", "messaging", "timing", "selection", "onboarding"].flatMap((test) => [`dn11_${test}_a`, `dn11_${test}_b`]);

  it("keeps the approved screen for the default offering and anything unknown", () => {
    for (const id of ["default", "dn12_other", "toString", "", null, undefined]) expect(paywallVariant(id)).toBe(STANDARD);
  });

  it("changes one thing per test, and never what Plus includes", () => {
    const changed = Object.fromEntries(ids.map((id) => {
      const variant = paywallVariant(id);
      expect([...variant.order].sort()).toEqual([...STANDARD.order].sort());
      return [id.replace("dn11_", ""), Object.keys(STANDARD).filter((key) => JSON.stringify(variant[key as keyof typeof variant]) !== JSON.stringify(STANDARD[key as keyof typeof STANDARD]))];
    }));
    expect(changed).toEqual({
      design_a: ["look"], design_b: ["look"],
      messaging_a: ["headline", "order"], messaging_b: ["headline"],
      timing_a: ["afterThirdSession"], timing_b: [],
      selection_a: [], selection_b: ["startsOn"],
      onboarding_a: [], onboarding_b: ["personalized"],
    });
  });

  it("orders benefits by setup choices only in the personalized side", () => {
    expect(benefitsFor(paywallVariant("dn11_onboarding_b"), ["quran", "journaling"])).toEqual(["offline", "ai", "record"]);
    expect(benefitsFor(paywallVariant("dn11_onboarding_b"), [])).toEqual(STANDARD.order);
    expect(benefitsFor(paywallVariant("dn11_onboarding_a"), ["quran"])).toEqual(STANDARD.order);
  });

  it("falls back to the default offering when none is current", () => {
    expect(offeringToShow({ current: null, all: { default: "standard" } })).toBe("standard");
    expect(offeringToShow({ current: "test", all: { default: "standard" } })).toBe("test");
    expect(offeringToShow({ current: null, all: {} })).toBeNull();
  });
});
