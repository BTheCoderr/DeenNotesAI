import { describe, expect, it, vi } from "vitest";

import { createImpressionTracker, startingPlan } from "./paywall-experiment";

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
