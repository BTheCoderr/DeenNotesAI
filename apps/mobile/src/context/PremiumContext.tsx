import type { PropsWithChildren } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { router } from "expo-router";
import { AppState, Platform, type AppStateStatus } from "react-native";
import type { CustomerInfo } from "react-native-purchases";

import Purchases from "react-native-purchases";

import type { PremiumGateReason } from "../contracts/premium";
import { useMobileSession } from "../hooks/useMobileSession";
import {
  configureRevenueCatBootstrap,
  fetchCustomerInfoSafe,
  isPurchasesConfigured,
  isRevenueCatAvailable,
  loginRevenueCatWithUserId,
  logoutRevenueCatIfConfigured,
  premiumActiveFromCustomerInfo,
  restorePurchasesNative,
} from "../lib/purchases/revenuecat-bootstrap";
import {
  clearPremiumCache,
  readPremiumCache,
  writePremiumCache,
} from "../lib/purchases/premium-storage";
import { logProductEvent } from "../lib/analytics/mobile-product-events";
import type { PaywallOutcome } from "../components/paywall/PremiumPaywallModal";
import { ContextualPremiumSheet } from "../components/paywall/ContextualPremiumSheet";
import { plusPaywallHref } from "../lib/purchases/paywall-route";
import { readActivityFlags } from "../lib/purchases/activity-flags";
import { decideSubscriptionPresentation, recordDismissal, type EntitlementState, type SubscriptionTrigger } from "../lib/purchases/presentation-policy";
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
  restorePurchases: () => Promise<boolean>;
  /** Premium-only features (khutbah, offline audio prep, etc.). */
  assertPremiumOrPaywall: (reason: PremiumGateReason) => boolean;
};

const PremiumCtx = createContext<PremiumContextValue | null>(null);

function useApplyCustomerInfo(
  setPremium: (v: boolean) => void,
  setHydrated: (v: boolean) => void,
) {
  return useCallback(
    async (fromNetwork: boolean) => {
      const info = await fetchCustomerInfoSafe();
      const active = premiumActiveFromCustomerInfo(info);
      setPremium(active);
      if (info) {
        await writePremiumCache({ active, updatedAtEpochMs: Date.now() });
      }
      if (fromNetwork) setHydrated(true);
    },
    [setPremium, setHydrated],
  );
}

function RevenueCatIdentityBridge({
  children,
  onLogoutReset,
}: PropsWithChildren<{ onLogoutReset: () => void }>) {
  const auth = useMobileSession();
  const authLaneRef = useRef<string | "__uninitialized__">("__uninitialized__");
  const hadAuthenticatedUserRef = useRef(false);

  useEffect(() => {
    if (!isRevenueCatAvailable()) return;
    if (!auth.ready) return;
    const lane = auth.session?.user?.id ?? "";
    if (authLaneRef.current === lane) return;
    authLaneRef.current = lane;
    void (async () => {
      await configureRevenueCatBootstrap();
      if (lane) {
        hadAuthenticatedUserRef.current = true;
        await loginRevenueCatWithUserId(lane);
      } else {
        await logoutRevenueCatIfConfigured();
        if (hadAuthenticatedUserRef.current) {
          hadAuthenticatedUserRef.current = false;
          onLogoutReset();
        }
      }
    })();
  }, [auth.ready, auth.session?.user?.id, onLogoutReset]);

  return children;
}

export function PremiumProvider({ children }: PropsWithChildren) {
  const [isPremium, setIsPremium] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [paywallReason, setPaywallReason] = useState<PremiumGateReason | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [entitlement, setEntitlement] = useState<EntitlementState>("unknown");
  const auth = useMobileSession();
  const owner = auth.session?.user.id ?? null;

  const applyCustomerInfo = useApplyCustomerInfo(setIsPremium, setIsHydrated);

  const onLogoutReset = useCallback(() => {
    setIsPremium(false);
    setEntitlement("unknown");
    void clearPremiumCache();
  }, []);

  const refreshEntitlements = useCallback(async () => {
    if (!isRevenueCatAvailable()) {
      setIsHydrated(true);
      return;
    }
    await configureRevenueCatBootstrap();
    await applyCustomerInfo(true);
  }, [applyCustomerInfo]);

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
          logProductEvent("paywall_viewed");
          logProductEvent("paywall_trigger", { category: triggerCategory(reason) });
          return;
        }
        presentFullPaywall(reason);
      })();
    },
    [entitlement, isPremium, owner, presentFullPaywall],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const cache = await readPremiumCache();
      if (cancelled) return;
      if (cache) {
        setIsPremium(cache.active);
        setEntitlement(cache.active ? "premium" : "free");
      }
      await refreshEntitlements();
      if (!cancelled && isRevenueCatAvailable()) {
        const info = await fetchCustomerInfoSafe();
        if (!info && !cache) setEntitlement("unknown");
        else if (info) setEntitlement(premiumActiveFromCustomerInfo(info) ? "premium" : "free");
      } else if (!cancelled && !isRevenueCatAvailable()) {
        setEntitlement("unknown");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshEntitlements]);

  useEffect(() => {
    if (!isRevenueCatAvailable()) return;
    void configureRevenueCatBootstrap();
    const handler = (info: CustomerInfo) => {
      const active = premiumActiveFromCustomerInfo(info);
      setIsPremium(active);
      setEntitlement(active ? "premium" : "free");
      void writePremiumCache({ active, updatedAtEpochMs: Date.now() });
    };
    Purchases.addCustomerInfoUpdateListener(handler);
    return () => {
      Purchases.removeCustomerInfoUpdateListener(handler);
    };
  }, []);

  useEffect(() => {
    if (!isRevenueCatAvailable()) return;
    const sub = (s: AppStateStatus) => {
      if (s === "active") void refreshEntitlements();
    };
    const ac = AppState.addEventListener("change", sub);
    return () => ac.remove();
  }, [refreshEntitlements]);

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

  const restorePurchases = useCallback(async (): Promise<boolean> => {
    await configureRevenueCatBootstrap();
    if (!isPurchasesConfigured()) return false;
    try {
      const info = await restorePurchasesNative();
      await refreshEntitlements();
      return premiumActiveFromCustomerInfo(info);
    } catch {
      await refreshEntitlements();
      return false;
    }
  }, [refreshEntitlements]);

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
      restorePurchases,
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
      restorePurchases,
      assertPremiumOrPaywall,
    ],
  );

  return (
    <PremiumCtx.Provider value={value}>
      <RevenueCatIdentityBridge onLogoutReset={onLogoutReset}>{children}</RevenueCatIdentityBridge>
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
  if (reason === "ramadan_planning") return "premium_planner_requested";
  return "settings_membership";
}

function triggerCategory(reason: PremiumGateReason): "membership" | "quota" | "feature" | "discovery" {
  if (reason === "compose_ai_quota") return "quota";
  if (reason === "general") return "membership";
  if (reason === "after_onboarding" || reason === "after_first_generation") return "discovery";
  return "feature";
}

export function usePremium(): PremiumContextValue {
  const v = useContext(PremiumCtx);
  if (!v) throw new Error("usePremium requires PremiumProvider");
  return v;
}
