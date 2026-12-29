import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { PurchasesOffering, PurchasesPackage } from "react-native-purchases";
import Purchases, { PACKAGE_TYPE } from "react-native-purchases";

import {
  type PremiumGateReason,
} from "../../contracts/premium";
import { Button, IconButton } from "../../design-system/Button";
import { Mark } from "../../design-system/Mark";
import {
  COPY_PURCHASE_INCOMPLETE,
  COPY_RESTORE_INCOMPLETE,
} from "../../contracts/review-user-copy";
import {
  logProductEvent,
  logTrialSignalsFromCustomerInfo,
} from "../../lib/analytics/mobile-product-events";
import { getLegalPrivacyUrl, getLegalTermsUrl } from "../../lib/purchases/expo-extra";
import { createImpressionTracker, startingPlan, type PaywallPlan } from "../../lib/purchases/paywall-experiment";
import {
  COPY_PREVIEW_PRICING,
  COPY_PREVIEW_PURCHASE_DISABLED,
  DEV_PREVIEW_ANNUAL_PRICE,
  DEV_PREVIEW_MONTHLY_PRICE,
  developmentPreviewOfferingsAllowed,
} from "../../lib/purchases/preview-offerings";
import {
  premiumActiveFromCustomerInfo,
  purchasePackage,
  restorePurchasesNative,
  configureRevenueCatBootstrap,
  isPurchasesConfigured,
  isRevenueCatAvailable,
} from "../../lib/purchases/revenuecat-bootstrap";
import { PlanOption } from "../../design-system/Lists";
import { Icon } from "../../design-system/Icon";
import { HeaderBar } from "../../design-system/Chrome";
import { ErrorNote, Skeleton } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { usePremium } from "../../hooks/usePremium";
import { useTheme } from "../../theme/ThemeProvider";

export type PaywallOutcome = "user_closed" | "purchase_completed" | "restore_completed";

export type PremiumPaywallModalProps = {
  visible: boolean;
  reason: PremiumGateReason | null;
  onOutcome: (kind: PaywallOutcome) => void;
  onPurchaseSuccess?: () => void | Promise<void>;
  /** Dedicated route presentation. View plans always uses this path. */
  asScreen?: boolean;
};

const PLUS_ADDS = [
  "Record khutbahs and keep them on this phone",
  "Save recitation audio and listen offline",
  "AI help beyond the five free uses, within a shared daily limit",
];

/** One line on why this opened. Nothing when someone simply came to look. */
const REASON_LINE: Partial<Record<PremiumGateReason, string>> = {
  compose_ai_quota: "You have used your five free AI reflections. Writing your own notes is always free.",
  khutbah_recording: "Recording a khutbah is part of Plus.",
  offline_quran_audio: "Saving recitation is part of Plus. Listening online is free.",
  advanced_prayer_reminders: "Extra reminders are part of Plus. The five daily ones are free.",
};

function settleUserClose(reason: PremiumGateReason | null, finalize: (o: PaywallOutcome) => void) {
  logProductEvent("paywall_dismissed", reason ? { reason } : {});
  finalize("user_closed");
}

type CatalogSnapshot = {
  state: "preview" | "no_iap" | "sdk_unready" | "offerings_error" | "offerings_empty" | "ready";
  annual: PurchasesPackage | null;
  monthly: PurchasesPackage | null;
  /** The offering on screen. Set only when its plans can be shown. */
  offering: PurchasesOffering | null;
};

async function fetchCatalog(): Promise<CatalogSnapshot> {
  const preview = developmentPreviewOfferingsAllowed({
    isDev: typeof __DEV__ !== "undefined" && __DEV__,
    purchasesAvailable: isRevenueCatAvailable(),
  });
  if (preview) {
    return { state: "preview", annual: null, monthly: null, offering: null };
  }
  if (!isRevenueCatAvailable()) {
    return { state: "no_iap", annual: null, monthly: null, offering: null };
  }

  await configureRevenueCatBootstrap();
  if (!isPurchasesConfigured()) {
    return { state: "sdk_unready", annual: null, monthly: null, offering: null };
  }

  try {
    const offers = await Purchases.getOfferings();
    const current = offers.current;
    const pkgs = current?.availablePackages ?? [];

    // Chosen by package, never by product id, so store products can be renamed. Other packages, such as weekly, are not offered.
    const annual =
      current?.annual ??
      pkgs.find((p) => p.packageType === PACKAGE_TYPE.ANNUAL) ??
      null;

    const monthly =
      current?.monthly ??
      pkgs.find((p) => p.packageType === PACKAGE_TYPE.MONTHLY) ??
      null;

    if (!annual && !monthly) {
      return { state: "offerings_empty", annual: null, monthly: null, offering: null };
    }
    return { state: "ready", annual, monthly, offering: current };
  } catch {
    return { state: "offerings_error", annual: null, monthly: null, offering: null };
  }
}

function PaywallBody({
  reason,
  onOutcome,
  onPurchaseSuccess,
  visible,
}: {
  reason: PremiumGateReason | null;
  onOutcome: (kind: PaywallOutcome) => void;
  onPurchaseSuccess?: () => void | Promise<void>;
  visible: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"purchase-year" | "purchase-month" | "restore" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [annualPkg, setAnnualPkg] = useState<PurchasesPackage | null>(null);
  const [monthlyPkg, setMonthlyPkg] = useState<PurchasesPackage | null>(null);
  const [catalogState, setCatalogState] = useState<
    "idle" | "loading" | "preview" | "no_iap" | "sdk_unready" | "offerings_error" | "offerings_empty" | "ready"
  >("idle");
  const [offeringsBusy, setOfferingsBusy] = useState(false);
  const [offering, setOffering] = useState<PurchasesOffering | null>(null);
  /** Null until someone taps a plan, so a slow load never overrides their choice. */
  const [planTapped, setPlanTapped] = useState<PaywallPlan | null>(null);
  const [impressions] = useState(() =>
    createImpressionTracker((shown: PurchasesOffering) => Purchases.trackCustomPaywallImpression({ offering: shown })),
  );
  const { c, gutter } = useTheme();
  const { isPremium, loading: premiumLoading } = usePremium();
  const insets = useSafeAreaInsets();

  function finalize(kind: PaywallOutcome) {
    onOutcome(kind);
  }

  const applyCatalog = useCallback((result: CatalogSnapshot) => {
    setAnnualPkg(result.annual);
    setMonthlyPkg(result.monthly);
    setOffering(result.offering);
    setCatalogState(result.state);
    setOfferingsBusy(false);
  }, []);

  const reloadOfferings = useCallback(async () => {
    setErr(null);
    setOfferingsBusy(true);
    setCatalogState("loading");
    setAnnualPkg(null);
    setMonthlyPkg(null);
    setOffering(null);
    applyCatalog(await fetchCatalog());
  }, [applyCatalog]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    void fetchCatalog().then((result) => {
      if (cancelled) return;
      applyCatalog(result);
    });
    return () => {
      cancelled = true;
    };
  }, [visible, applyCatalog]);
  const shownCatalog = visible ? catalogState : "idle";
  const preview = shownCatalog === "preview";
  const annualPrice = preview ? DEV_PREVIEW_ANNUAL_PRICE : annualPkg?.product.priceString;
  const monthlyPrice = preview ? DEV_PREVIEW_MONTHLY_PRICE : monthlyPkg?.product.priceString;
  const canShowPlans = preview || shownCatalog === "ready";

  useEffect(() => {
    if (!visible) impressions.closed();
    else if (shownCatalog === "ready" && !premiumLoading) impressions.shown(offering, isPremium);
  }, [visible, shownCatalog, offering, isPremium, premiumLoading, impressions]);

  async function onBuy(kind: "annual" | "monthly") {
    if (preview) {
      setErr(COPY_PREVIEW_PURCHASE_DISABLED);
      return;
    }
    const pkg = kind === "annual" ? annualPkg : monthlyPkg;
    if (!pkg) return;
    setBusy(kind === "annual" ? "purchase-year" : "purchase-month");
    setErr(null);
    logProductEvent("purchase_attempt", { plan: kind });
    logProductEvent("purchase_started");
    logProductEvent("subscription_plan_selected", { plan: kind });
    try {
      const info = await purchasePackage(pkg);
      logProductEvent("purchase_success", { plan: kind, active: premiumActiveFromCustomerInfo(info) });
      logProductEvent("purchase_completed");
      logTrialSignalsFromCustomerInfo(info, pkg.product.identifier);
      await onPurchaseSuccess?.();
      finalize("purchase_completed");
    } catch (e: unknown) {
      const u = e as { userCancelled?: boolean };
      if (u?.userCancelled) {
        logProductEvent("purchase_failed", { plan: kind, cancelled: true });
        logProductEvent("purchase_cancelled");
      } else {
        logProductEvent("purchase_failed", { plan: kind, cancelled: false });
        setErr(COPY_PURCHASE_INCOMPLETE);
      }
    } finally {
      setBusy(null);
    }
  }

  async function onRestore() {
    if (preview || !isRevenueCatAvailable()) {
      setErr(COPY_PREVIEW_PURCHASE_DISABLED);
      return;
    }
    setBusy("restore");
    setErr(null);
    logProductEvent("restore_attempt", {});
    try {
      const info = await restorePurchasesNative();
      if (!info) {
        setErr(COPY_RESTORE_INCOMPLETE);
        return;
      }
      logProductEvent("restore_success", { entitled: premiumActiveFromCustomerInfo(info) });
      logProductEvent("restore_completed");
      logTrialSignalsFromCustomerInfo(info, null);
      await onPurchaseSuccess?.();
      finalize("restore_completed");
    } catch {
      logProductEvent("restore_failed", {});
      setErr(COPY_RESTORE_INCOMPLETE);
    } finally {
      setBusy(null);
    }
  }

  const closeUser = () => {
    settleUserClose(reason, finalize);
    if (!router.canGoBack()) router.replace("/(tabs)");
  };

  const loading = offeringsBusy || shownCatalog === "loading" || shownCatalog === "idle";
  // One plan may be missing from the store. Always act on the one that is really shown.
  const planChoice = planTapped ?? startingPlan(offering?.identifier);
  const plan: PaywallPlan = planChoice === "annual" ? (annualPrice ? "annual" : "monthly") : monthlyPrice ? "monthly" : "annual";
  const planPrice = plan === "annual" ? `${annualPrice} a year` : `${monthlyPrice} a month`;
  const intro = !preview && Boolean((plan === "annual" ? annualPkg : monthlyPkg)?.product.introPrice);
  const line = reason ? REASON_LINE[reason] : undefined;

  function choose(next: PaywallPlan) {
    setPlanTapped(next);
    logProductEvent("subscription_plan_selected", { plan: next });
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <HeaderBar right={<IconButton icon="close" label="Close" onPress={closeUser} />} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 24 }}>
        <View style={{ alignItems: "center" }}>
          <Mark height={84} />
          <Text variant="title" center style={{ marginTop: 14 }}>
            {isPremium ? "You have Plus" : "Take the recitation with you"}
          </Text>
          {line && !isPremium ? (
            <Text variant="secondary" center style={{ marginTop: 8 }}>
              {line}
            </Text>
          ) : null}
        </View>
        <View style={{ marginTop: 20, gap: 14 }}>
          {PLUS_ADDS.map((text) => (
            <View key={text} style={{ flexDirection: "row", gap: 14 }}>
              <Icon name="check" color={c.goldText} />
              <Text variant="note" style={{ flex: 1 }}>
                {text}
              </Text>
            </View>
          ))}
        </View>
        <Text variant="secondary" style={{ marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: c.line }}>
          Always free: reading the Quran, basic prayer times, and every note you write.
        </Text>

        {isPremium ? (
          <Text variant="secondary" style={{ marginTop: 20 }}>
            Change or cancel in the App Store at any time.
          </Text>
        ) : canShowPlans ? (
          <View accessibilityRole="radiogroup" accessibilityLabel="Plan" style={{ marginTop: 18 }}>
            {annualPrice ? <PlanOption name="Yearly" price={`${annualPrice} a year`} selected={plan === "annual"} onPress={() => choose("annual")} /> : null}
            {monthlyPrice ? <PlanOption name="Monthly" price={`${monthlyPrice} a month`} selected={plan === "monthly"} onPress={() => choose("monthly")} /> : null}
            {intro ? (
              <Text variant="small" style={{ marginTop: 10 }}>
                The App Store lists an introductory offer for this plan. It confirms whether you can use it before you pay.
              </Text>
            ) : null}
            {preview ? (
              <Text variant="small" tone="goldText" style={{ marginTop: 10 }}>
                {COPY_PREVIEW_PRICING}
              </Text>
            ) : null}
          </View>
        ) : loading ? (
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading plans" style={{ marginTop: 28, gap: 10 }}>
            <Skeleton height={76} />
            <Skeleton height={76} />
          </View>
        ) : (
          <View style={{ marginTop: 22, gap: 12 }}>
            <Text variant="secondary">The App Store did not return any plans. Nothing was charged.</Text>
            <Button kind="quiet" label="Try again" onPress={() => void reloadOfferings()} />
          </View>
        )}
      </ScrollView>

      <View style={{ paddingHorizontal: gutter, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 12) }}>
        {err ? <ErrorNote>{err}</ErrorNote> : null}
        {!isPremium && canShowPlans ? (
          <>
            <Button
              label={preview ? "Preview only" : busy && busy !== "restore" ? "Waiting for the App Store" : `Subscribe, ${planPrice}`}
              disabled={preview || busy !== null}
              busy={busy !== null && busy !== "restore"}
              onPress={() => void onBuy(plan)}
            />
            <Text variant="small" center style={{ marginTop: 8 }}>
              Renews until you cancel in the App Store.
            </Text>
          </>
        ) : null}
        {isPremium ? <Button kind="quiet" label="Manage in the App Store" onPress={() => void Linking.openURL("https://apps.apple.com/account/subscriptions")} /> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
          <FooterLink label={busy === "restore" ? "Restoring…" : "Restore"} role="button" disabled={busy !== null} onPress={() => void onRestore()} />
          <FooterLink label="Terms" role="link" onPress={() => void Linking.openURL(getLegalTermsUrl())} />
          <FooterLink label="Privacy" role="link" onPress={() => void Linking.openURL(getLegalPrivacyUrl())} />
        </View>
      </View>
    </View>
  );
}

function FooterLink({ label, role, onPress, disabled }: { label: string; role: "button" | "link"; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole={role} accessibilityLabel={label} disabled={disabled} onPress={onPress} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: "center" }}>
      <Text variant="small" tone="emerald" style={{ fontWeight: "500" }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Approved local Plus screen. Production prices come only from RevenueCat. */
export function PremiumPaywallModal({
  visible,
  reason,
  onOutcome,
  onPurchaseSuccess,
  asScreen = false,
}: PremiumPaywallModalProps) {
  if (asScreen) {
    return (
      <PaywallBody
        visible={visible}
        reason={reason}
        onOutcome={onOutcome}
        onPurchaseSuccess={onPurchaseSuccess}
      />
    );
  }
  return (
    <Modal animationType="slide" visible={visible} presentationStyle="fullScreen" onRequestClose={() => onOutcome("user_closed")}>
      <PaywallBody
        visible={visible}
        reason={reason}
        onOutcome={onOutcome}
        onPurchaseSuccess={onPurchaseSuccess}
      />
    </Modal>
  );
}

export function PremiumPaywallScreen(props: Omit<PremiumPaywallModalProps, "visible" | "asScreen">) {
  return <PremiumPaywallModal {...props} visible asScreen />;
}
