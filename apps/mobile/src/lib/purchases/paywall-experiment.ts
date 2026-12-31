export type PaywallPlan = "annual" | "monthly";
export type PlusBenefit = "record" | "offline" | "ai";

/** How the Plus screen is shown. Plans, prices and what Plus includes are never part of a test. */
export type PaywallVariant = {
  look: "standard" | "mihrab" | "journal";
  headline: string;
  order: readonly PlusBenefit[];
  startsOn: PaywallPlan;
  /** Mentions Plus once, on Today, after the third visit. Otherwise it only opens when asked for. */
  afterThirdSession: boolean;
  /** Puts what someone chose during setup first. */
  personalized: boolean;
};

/** The approved screen. Used for the default offering, the A sides that match it, and anything unknown. */
export const STANDARD: PaywallVariant = {
  look: "standard",
  headline: "Take the recitation with you",
  order: ["record", "offline", "ai"],
  startsOn: "annual",
  afterThirdSession: false,
  personalized: false,
};

/** The ten RevenueCat offerings of the five 1.1 tests. Only one test may run at a time. */
const VARIANTS: Readonly<Record<string, Partial<PaywallVariant>>> = {
  dn11_design_a: { look: "mihrab" },
  dn11_design_b: { look: "journal" },
  dn11_messaging_a: { headline: "Stay with what moved you", order: ["ai", "record", "offline"] },
  dn11_messaging_b: { headline: "Keep the khutbah and the recitation", order: ["record", "offline", "ai"] },
  dn11_timing_a: { afterThirdSession: true },
  dn11_timing_b: {},
  dn11_selection_a: { startsOn: "annual" },
  dn11_selection_b: { startsOn: "monthly" },
  dn11_onboarding_a: {},
  dn11_onboarding_b: { personalized: true },
};

export function paywallVariant(offeringId: string | null | undefined): PaywallVariant {
  const changes = offeringId && Object.hasOwn(VARIANTS, offeringId) ? VARIANTS[offeringId] : undefined;
  return changes ? { ...STANDARD, ...changes } : STANDARD;
}

/** The plan selected when the Plus screen opens. */
export function startingPlan(offeringId: string | null | undefined): PaywallPlan {
  return paywallVariant(offeringId).startsOn;
}

const CLOSEST: Readonly<Record<string, PlusBenefit>> = { quran: "offline", learning: "offline", jummah: "record", journaling: "ai" };

/** The same benefits, with those nearest to what someone chose first. The choices stay on the phone. */
export function benefitsFor(variant: PaywallVariant, chosen: readonly string[]): readonly PlusBenefit[] {
  if (!variant.personalized) return variant.order;
  const first = chosen.map((id) => CLOSEST[id]).filter((id): id is PlusBenefit => Boolean(id));
  return [...new Set([...first, ...variant.order])];
}

/** The offering to show. When RevenueCat names none for this person, the standard one still works. */
export function offeringToShow<Offering>(offers: { current: Offering | null; all: Record<string, Offering> }): Offering | null {
  return offers.current ?? offers.all.default ?? null;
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
