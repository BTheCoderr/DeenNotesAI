import { describe, expect, it } from "vitest";

import { decideSubscriptionPresentation } from "./presentation-policy";
import { plusPaywallHref, shouldPresentSubscriptionScreen } from "./paywall-route";
import {
  annualSavingsPercent,
  DEV_PREVIEW_ANNUAL_AMOUNT,
  DEV_PREVIEW_MONTHLY_AMOUNT,
  developmentPreviewOfferingsAllowed,
} from "./preview-offerings";

describe("subscription presentation without native purchasing", () => {
  const context = { reading: false, audio: false, recording: false, prayerOrQibla: false, composing: false, offline: false, purchasesAvailable: false };
  const memory = { meaningfulSessions: 4, lastUnsolicitedAt: null, dismissals: 0, cooldownUntil: null };

  it("still opens the full paywall when View plans is explicit", () => {
    expect(decideSubscriptionPresentation({
      trigger: "settings_membership",
      entitlement: "unknown",
      explicit: true,
      nowMs: 1,
      memory,
      context,
    }).type).toBe("full");
    expect(shouldPresentSubscriptionScreen({ explicit: true, entitlement: "unknown" })).toBe(true);
    expect(plusPaywallHref("general").pathname).toBe("/plus");
  });

  it("keeps preview prices inside development only", () => {
    expect(developmentPreviewOfferingsAllowed({ isDev: true, purchasesAvailable: false })).toBe(true);
    expect(developmentPreviewOfferingsAllowed({ isDev: false, purchasesAvailable: false })).toBe(false);
    expect(developmentPreviewOfferingsAllowed({ isDev: true, purchasesAvailable: true })).toBe(false);
    expect(annualSavingsPercent(DEV_PREVIEW_MONTHLY_AMOUNT, DEV_PREVIEW_ANNUAL_AMOUNT)).toBe(17);
  });
});
