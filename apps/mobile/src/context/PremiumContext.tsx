import type { PropsWithChildren } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { router } from "expo-router";
import { AppState, Platform, type AppStateStatus } from "react-native";
import type { CustomerInfo } from "react-native-purchases";

import Purchases from "react-native-purchases";

import type { PremiumGateReason } from "../contracts/premium";
import { useMobileSession } from "../hooks/useMobileSession";
import { configureRevenueCatBootstrap, isPurchasesConfigured, isRevenueCatAvailable, storeSdk } from "../lib/purchases/revenuecat-bootstrap";
import { createPremiumSession, type PremiumState } from "../lib/purchases/premium-session";
import { readPremiumCache, writePremiumCache } from "../lib/purchases/premium-storage";
import { logProductEvent } from "../lib/analytics/mobile-product-events";
import type { PaywallOutcome } from "../components/paywall/PremiumPaywallModal";
import { ContextualPremiumSheet } from "../components/paywall/ContextualPremiumSheet";
import { plusPaywallHref } from "../lib/purchases/paywall-route";
import { readActivityFlags } from "../lib/purchases/activity-flags";
import { decideSubscriptionPresentation, recordDismissal, recordUnsolicited, type EntitlementState, type SubscriptionTrigger } from "../lib/purchases/presentation-policy";
import { readPresentationMemory, writePresentationMemory } from "../lib/purchases/presentation-storage";
import { readSessionMemory } from "../lib/retention/session-storage";

export type PremiumContextValue = {
  /** True when entitled for DeenNotes Plus (RevenueCat entitlement). */
  isPremium: boolean;
  /** First-time SDK + cache handshake complete (or skipped on unsupported platforms). */
  isHydrated: boolean;
  /**
   * True while RevenueCat entitlement is unresolved on a purchases-capable iOS build.
   * Cached `isPremium` may already be applied to reduce UI flicker.
   */
  loading: boolean;
  /** Purchases SDK is linked and an iOS API key is present. */
  purchasesAvailable: boolean;
  entitlement: EntitlementState;
  openPaywall: (reason?: PremiumGateReason) => void;
  closePaywall: () => void;
  refreshEntitlements: () => Promise<void>;
  /** Alias for `refreshEntitlements` — sync entitlements after purchase/restore/session change. */
  refreshPremiumStatus: () => Promise<void>;
  /** Runs a purchase or restore for the account here now. Throws when the store does not know the account yet. */
  transact: (action: () => Promise<CustomerInfo>) => Promise<{ info: CustomerInfo; active: boolean }>;
  /** Premium-only features (khutbah, offline audio prep, etc.). */
  assertPremiumOrPaywall: (reason: PremiumGateReason) => boolean;
};

const PremiumCtx = createContext<PremiumContextValue | null>(null);

export function PremiumProvider({ children }: PropsWithChildren) {
  const [plus, setPlus] = useState<PremiumState>({ owner: undefined, entitlement: "unknown", hydrated: false });
  const [paywallReason, setPaywallReason] = useState<PremiumGateReason | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const auth = useMobileSession();
  const owner = auth.session?.user.id ?? null;

  const [session] = useState(() =>
    createPremiumSession({ sdk: storeSdk, cache: { read: readPremiumCache, write: writePremiumCache }, changed: setPlus }),
  );
  // Until the session has heard about a new account, the last account's answer must not show for even one frame.
  const mine = auth.ready && plus.owner === owner;
  const entitlement: EntitlementState = mine ? plus.entitlement : "unknown";
  const isPremium = entitlement === "premium";
  const isHydrated = !isRevenueCatAvailable() || (mine && plus.hydrated);

  const refreshEntitlements = useCallback(async () => {
    if (isRevenueCatAvailable()) await session.refresh();
  }, [session]);

  const transact = useCallback((action: () => Promise<CustomerInfo>) => session.transact(action), [session]);

  const presentFullPaywall = useCallback(
    (reason: PremiumGateReason) => {
      logProductEvent("paywall_shown", { reason });
      logProductEvent("paywall_viewed");
      logProductEvent("paywall_trigger", { category: triggerCategory(reason) });
      setPaywallReason(reason);
      setSheetOpen(false);
      router.push(plusPaywallHref(reason));
    },
    [],
  );

  const openPaywall = useCallback(
    (reason: PremiumGateReason = "general") => {
      void (async () => {
        const memory = await readPresentationMemory(owner);
        const sessions = await readSessionMemory(owner);
        const explicit = reason === "general" || reason === "compose_ai_quota" || reason === "khutbah_recording" || reason === "offline_quran_audio" || reason === "advanced_prayer_reminders" || reason === "ramadan_planning" || reason === "reflect_cloud_sync";
        const decision = decideSubscriptionPresentation({
          trigger: triggerFor(reason),
          entitlement: isPremium ? "premium" : entitlement,
          explicit,
          nowMs: Date.now(),
          memory: { ...memory, meaningfulSessions: Math.max(memory.meaningfulSessions, sessions.meaningfulSessions) },
          context: {
            ...readActivityFlags(),
            offline: false,
            purchasesAvailable: Platform.OS === "ios" && isRevenueCatAvailable(),
          },
        });
        if (explicit) {
          presentFullPaywall(reason);
          return;
        }
        if (decision.type === "none") return;
        if (decision.type === "sheet" || decision.type === "inline") {
          setPaywallReason(reason);
          setSheetOpen(true);
          if (reason === "discovery") void writePresentationMemory(owner, recordUnsolicited(memory, Date.now())).catch(() => {});
          logProductEvent("paywall_trigger", { category: triggerCategory(reason) });
          return;
        }
        presentFullPaywall(reason);
      })();
    },
    [entitlement, isPremium, owner, presentFullPaywall],
  );

  useEffect(() => {
    if (auth.ready && isRevenueCatAvailable()) void session.setOwner(owner);
  }, [auth.ready, owner, session]);

  useEffect(() => {
    if (!isRevenueCatAvailable()) return;
    let listening = true;
    const handler = (info: CustomerInfo) => void session.heard(info);
    void configureRevenueCatBootstrap().then(() => {
      if (listening && isPurchasesConfigured()) Purchases.addCustomerInfoUpdateListener(handler);
    });
    const ac = AppState.addEventListener("change", (s: AppStateStatus) => {
      if (s === "active") void session.refresh();
    });
    return () => {
      listening = false;
      ac.remove();
      Purchases.removeCustomerInfoUpdateListener(handler);
    };
  }, [session]);

  // Premium remains available on explicit requests and at existing feature/quota gates.
  // No timed interruption after onboarding or the first successful generation.

  const closePaywall = useCallback(() => {
    setSheetOpen(false);
    setPaywallReason(null);
  }, []);

  const onPaywallOutcome = useCallback((kind: PaywallOutcome) => {
    if (kind === "user_closed") {
      void readPresentationMemory(owner).then((memory) => writePresentationMemory(owner, recordDismissal(memory, Date.now())));
    }
    closePaywall();
  }, [closePaywall, owner]);

  const assertPremiumOrPaywall = useCallback(
    (reason: PremiumGateReason): boolean => {
      if (!isHydrated) return true;
      const gated = Platform.OS === "ios" && isRevenueCatAvailable();
      if (!gated || isPremium) return true;
      openPaywall(reason);
      return false;
    },
    [isHydrated, isPremium, openPaywall],
  );

  const purchasesAvailable =
    Platform.OS === "ios" && isRevenueCatAvailable();

  const loading = purchasesAvailable && !isHydrated;

  const value = useMemo<PremiumContextValue>(
    () => ({
      isPremium,
      isHydrated,
      loading,
      purchasesAvailable,
      entitlement,
      openPaywall,
      closePaywall,
      refreshEntitlements,
      refreshPremiumStatus: refreshEntitlements,
      transact,
      assertPremiumOrPaywall,
    }),
    [
      isPremium,
      isHydrated,
      loading,
      purchasesAvailable,
      entitlement,
      openPaywall,
      closePaywall,
      refreshEntitlements,
      transact,
      assertPremiumOrPaywall,
    ],
  );

  return (
    <PremiumCtx.Provider value={value}>
      {children}
      <ContextualPremiumSheet
        open={sheetOpen}
        reason={paywallReason}
        onClose={() => onPaywallOutcome("user_closed")}
        onUpgrade={() => presentFullPaywall(paywallReason ?? "general")}
      />
    </PremiumCtx.Provider>
  );
}

function triggerFor(reason: PremiumGateReason): SubscriptionTrigger {
  if (reason === "after_onboarding") return "onboarding_complete";
  if (reason === "after_first_generation") return "first_ai_success";
  if (reason === "compose_ai_quota") return "free_ai_quota_exhausted";
  if (reason === "offline_quran_audio") return "offline_audio_requested";
  if (reason === "khutbah_recording") return "khutbah_recording_requested";
  if (reason === "advanced_prayer_reminders") return "advanced_reminders_requested";
  if (reason === "discovery") return "engaged_user_discovery";
  if (reason === "ramadan_planning") return "premium_planner_requested";
  return "settings_membership";
}

function triggerCategory(reason: PremiumGateReason): "membership" | "quota" | "feature" | "discovery" {
  if (reason === "compose_ai_quota") return "quota";
  if (reason === "general") return "membership";
  if (reason === "after_onboarding" || reason === "after_first_generation" || reason === "discovery") return "discovery";
  return "feature";
}

export function usePremium(): PremiumContextValue {
  const v = useContext(PremiumCtx);
  if (!v) throw new Error("usePremium requires PremiumProvider");
  return v;
}
