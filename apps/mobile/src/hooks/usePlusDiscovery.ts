import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import Purchases from "react-native-purchases";

import { offeringToShow, paywallVariant } from "../lib/purchases/paywall-experiment";
import { usePremium } from "./usePremium";

/** Long enough to see Today first. */
const SETTLE_MS = 2500;

/** Mentions Plus once after the third visit, only for people RevenueCat placed in that side of the timing test. */
export function usePlusDiscovery(ready: boolean) {
  const { entitlement, isHydrated, purchasesAvailable, openPaywall } = usePremium();
  const wanted = ready && purchasesAvailable && isHydrated && entitlement === "free";
  useFocusEffect(
    useCallback(() => {
      if (!wanted) return;
      let here = true;
      const timer = setTimeout(() => {
        void Purchases.getOfferings()
          .then((offers) => {
            if (here && paywallVariant(offeringToShow(offers)?.identifier).afterThirdSession) openPaywall("discovery");
          })
          .catch(() => {});
      }, SETTLE_MS);
      return () => {
        here = false;
        clearTimeout(timer);
      };
    }, [openPaywall, wanted]),
  );
}
