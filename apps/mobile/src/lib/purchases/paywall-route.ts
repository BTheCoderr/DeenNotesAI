import type { PremiumGateReason } from "../../contracts/premium";

/** Dedicated Mihrab paywall. Presentation never depends on purchase availability. */
export function plusPaywallHref(reason: PremiumGateReason = "general"): {
  pathname: "/plus";
  params: { reason: PremiumGateReason };
} {
  return { pathname: "/plus", params: { reason } };
}

export function shouldPresentSubscriptionScreen(input: {
  explicit: boolean;
  entitlement: "premium" | "free" | "unknown";
}): boolean {
  if (input.entitlement === "premium" && !input.explicit) return false;
  return true;
}
