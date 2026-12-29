/**
 * Hosted RevenueCat paywalls are intentionally unused.
 * DeenNotes presents the local Mihrab Plus screen, while RevenueCat still supplies
 * offerings, localized prices, eligibility, purchases, restoration, and entitlements.
 */
export type RevenueCatPaywallFlowOutcome =
  | "purchased"
  | "restored"
  | "cancelled"
  | "already_entitled"
  | "error"
  | "fallback_custom";

/** Always returns fallback so a hosted template cannot replace the approved local screen. */
export async function presentRevenueCatPaywallForDeenNotes(): Promise<RevenueCatPaywallFlowOutcome> {
  return "fallback_custom";
}
