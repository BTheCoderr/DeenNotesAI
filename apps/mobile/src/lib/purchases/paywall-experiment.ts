export type PaywallPlan = "annual" | "monthly";

/**
 * RevenueCat offerings that begin on Monthly. The A side (`dn11_selection_a`),
 * the default offering and anything unknown begin on Yearly.
 */
const MONTHLY_FIRST: ReadonlySet<string> = new Set(["dn11_selection_b"]);

/** The plan selected when the Plus screen opens. Prices and plans shown never depend on this. */
export function startingPlan(offeringId: string | null | undefined): PaywallPlan {
  return offeringId && MONTHLY_FIRST.has(offeringId) ? "monthly" : "annual";
}

/**
 * Reports the Plus screen to RevenueCat at most once per opening. RevenueCat
 * needs this for a screen it did not draw, or people in a test look as if they
 * never saw it. A failure here is ignored so it can never block the screen.
 */
export function createImpressionTracker<Offering>(send: (offering: Offering) => Promise<unknown>) {
  let sent = false;
  return {
    shown(offering: Offering | null, hasPlus: boolean) {
      if (sent || hasPlus || !offering) return;
      sent = true;
      try {
        void send(offering).catch(() => {});
      } catch {
        // The screen matters more than the count.
      }
    },
    closed() {
      sent = false;
    },
  };
}
