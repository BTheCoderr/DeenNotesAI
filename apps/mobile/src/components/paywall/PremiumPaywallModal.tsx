import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { PurchasesPackage } from "react-native-purchases";
import Purchases, { PACKAGE_TYPE } from "react-native-purchases";

import {
  PRODUCT_MONTHLY_DEENNOTES,
  PRODUCT_YEARLY_DEENNOTES,
  type PremiumGateReason,
} from "../../contracts/premium";
import { Button, IconButton } from "../../design-system/Button";
import { Mark } from "../../design-system/Mark";
import {
  COPY_PURCHASE_INCOMPLETE,
  COPY_RESTORE_INCOMPLETE,
  COPY_SUBSCRIPTIONS_CATALOG_RETRY,
} from "../../contracts/review-user-copy";
import {
  logProductEvent,
  logTrialSignalsFromCustomerInfo,
} from "../../lib/analytics/mobile-product-events";
import { getLegalPrivacyUrl, getLegalTermsUrl } from "../../lib/purchases/expo-extra";
import {
  annualSavingsPercent,
  COPY_PREVIEW_PRICING,
  COPY_PREVIEW_PURCHASE_DISABLED,
  DEV_PREVIEW_ANNUAL_AMOUNT,
  DEV_PREVIEW_ANNUAL_PRICE,
  DEV_PREVIEW_MONTHLY_AMOUNT,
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
import { Icon, type IconName } from "../../design-system/Icon";
import { Section } from "../../design-system/Row";
import { Text } from "../../design-system/Text";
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

const PLUS_BENEFITS: { title: string; body: string; icon: IconName }[] = [
  {
    title: "More AI reflections",
    body: "Plus includes more saved AI reflections than the free allowance. Requests still share a daily limit, and you can always write your own notes.",
    icon: "pen",
  },
  {
    title: "Khutbah recordings",
    body: "Save khutbah recordings on this device and write from them.",
    icon: "mic",
  },
  {
    title: "Offline listening",
    body: "Download surah audio to listen offline. Online listening stays free.",
    icon: "book",
  },
  {
    title: "Advanced reminders",
    body: "Optional lead times and special reminders. Basic prayer reminders stay free.",
    icon: "bell",
  },
  {
    title: "Advanced planning",
    body: "Personal planning tools around prayer. Calendar browsing and daily schedules stay free.",
    icon: "list",
  },
  {
    title: "Cloud reflection library",
    body: "Signed-in reflections stay available across revisits.",
    icon: "mark",
  },
];

const FREE_POINTS = [
  "Quran reading and online listening",
  "Daily prayer times and calendar browsing",
  "Personal notes and reflections",
  "Basic prayer reminders",
];

function ReasonLine({ reason }: { reason: PremiumGateReason | null }) {
  if (!reason || reason === "general") return null;
  const copy: Partial<Record<PremiumGateReason, string>> = {
    compose_ai_quota: "Your free AI credits are used up. Plus still shares the daily limit across all users.",
    khutbah_recording: "Record khutbahs on this device with Plus.",
    offline_quran_audio: "Download recitations with Plus. Online listening remains free.",
    advanced_prayer_reminders: "Optional lead times and speciality reminders stay with Plus. Daily salah reminders stay free.",
    ramadan_planning: "Advanced planning tools stay with Plus. Calendar browsing remains free.",
    reflect_cloud_sync: "Keep your signed-in reflections in one library.",
    after_onboarding: "Plus is optional. The free app already covers daily prayer, Quran reading, and personal notes.",
    after_first_generation: "If that reflection helped, Plus is available whenever you want it.",
  };
  const line = copy[reason];
  if (!line) return null;
  return <Text variant="secondary" tone="goldText">{line}</Text>;
}

function settleUserClose(reason: PremiumGateReason | null, finalize: (o: PaywallOutcome) => void) {
  logProductEvent("paywall_dismissed", reason ? { reason } : {});
  finalize("user_closed");
}

type CatalogSnapshot = {
  state: "preview" | "no_iap" | "sdk_unready" | "offerings_error" | "offerings_empty" | "ready";
  annual: PurchasesPackage | null;
  monthly: PurchasesPackage | null;
};

async function fetchCatalog(): Promise<CatalogSnapshot> {
  const preview = developmentPreviewOfferingsAllowed({
    isDev: typeof __DEV__ !== "undefined" && __DEV__,
    purchasesAvailable: isRevenueCatAvailable(),
  });
  if (preview) {
    return { state: "preview", annual: null, monthly: null };
  }
  if (!isRevenueCatAvailable()) {
    return { state: "no_iap", annual: null, monthly: null };
  }

  await configureRevenueCatBootstrap();
  if (!isPurchasesConfigured()) {
    return { state: "sdk_unready", annual: null, monthly: null };
  }

  try {
    const offers = await Purchases.getOfferings();
    const current = offers.current;
    const pkgs = current?.availablePackages ?? [];

    const annual =
      current?.annual ??
      pkgs.find((p) => (p.product?.identifier ?? "") === PRODUCT_YEARLY_DEENNOTES) ??
      pkgs.find((p) => p.identifier === PRODUCT_YEARLY_DEENNOTES) ??
      pkgs.find((p) => p.packageType === PACKAGE_TYPE.ANNUAL) ??
      null;

    const monthly =
      current?.monthly ??
      pkgs.find((p) => (p.product?.identifier ?? "") === PRODUCT_MONTHLY_DEENNOTES) ??
      pkgs.find((p) => p.identifier === PRODUCT_MONTHLY_DEENNOTES) ??
      pkgs.find((p) => p.packageType === PACKAGE_TYPE.MONTHLY) ??
      null;

    if (!annual && !monthly) {
      return { state: "offerings_empty", annual: null, monthly: null };
    }
    return { state: "ready", annual, monthly };
  } catch {
    return { state: "offerings_error", annual: null, monthly: null };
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
  const [planChoice, setPlanChoice] = useState<"annual" | "monthly">("annual");
  const { c, gutter } = useTheme();

  function finalize(kind: PaywallOutcome) {
    onOutcome(kind);
  }

  const applyCatalog = useCallback((result: CatalogSnapshot) => {
    setAnnualPkg(result.annual);
    setMonthlyPkg(result.monthly);
    setCatalogState(result.state);
    setOfferingsBusy(false);
  }, []);

  const reloadOfferings = useCallback(async () => {
    setErr(null);
    setOfferingsBusy(true);
    setCatalogState("loading");
    setAnnualPkg(null);
    setMonthlyPkg(null);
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
  const annualAmount = preview ? DEV_PREVIEW_ANNUAL_AMOUNT : annualPkg?.product.price;
  const monthlyAmount = preview ? DEV_PREVIEW_MONTHLY_AMOUNT : monthlyPkg?.product.price;
  const savings = annualAmount && monthlyAmount ? annualSavingsPercent(monthlyAmount, annualAmount) : null;
  const canShowPlans = preview || shownCatalog === "ready";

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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "bottom", "left", "right"]}>
      <View style={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
          <Mark height={44} label="Mihrab bookmark" />
          <Text variant="subheading">DeenNotes Plus</Text>
        </View>
        <IconButton icon="close" label="Close subscription screen" onPress={closeUser} />
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 36, gap: 16 }} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: "center", paddingTop: 8, gap: 10 }}>
          <Mark height={72} label="Mihrab bookmark" />
          <Text variant="title" center>Make more room for reflection.</Text>
          <Text variant="lead" center>
            Keep your favorite recitations close, capture what you learn, and return to your reflections.
          </Text>
          <ReasonLine reason={reason} />
        </View>

        {preview ? <Text variant="small" tone="goldText" center>{COPY_PREVIEW_PRICING}</Text> : (
          <Text variant="small" center>
            Prices come from the App Store for your region. Trials appear only when the store returns them.
          </Text>
        )}

        {canShowPlans ? (
          <>
            {monthlyPrice ? (
              <PlanOption
                name="Monthly"
                price={preview ? `${monthlyPrice} · preview` : monthlyPrice}
                selected={planChoice === "monthly"}
                onPress={() => {
                  setPlanChoice("monthly");
                  logProductEvent("subscription_plan_selected", { plan: "monthly" });
                }}
              />
            ) : null}
            {annualPrice ? (
              <PlanOption
                name="Annual"
                price={preview ? `${annualPrice} · preview` : annualPrice}
                selected={planChoice === "annual"}
                onPress={() => {
                  setPlanChoice("annual");
                  logProductEvent("subscription_plan_selected", { plan: "annual" });
                }}
              />
            ) : null}
            {savings != null ? (
              <Text variant="small" tone="goldText">Annual saves {savings}% compared with monthly.</Text>
            ) : null}
            {!preview && annualPkg?.product.introPrice ? (
              <Text variant="small">The store lists an introductory offer for the annual plan. Eligibility is confirmed at checkout.</Text>
            ) : null}
            {!preview && monthlyPkg?.product.introPrice ? (
              <Text variant="small">The store lists an introductory offer for the monthly plan. Eligibility is confirmed at checkout.</Text>
            ) : null}
            <Button
              label={preview ? "Subscribe unavailable in preview" : busy ? "Working…" : `Continue with ${planChoice} plan`}
              disabled={preview || Boolean(busy)}
              busy={Boolean(busy)}
              onPress={() =>
                void (planChoice === "annual" && (preview || annualPkg)
                  ? onBuy("annual")
                  : preview || monthlyPkg
                    ? onBuy("monthly")
                    : annualPkg
                      ? onBuy("annual")
                      : undefined)
              }
            />
            {preview ? <Text variant="secondary">{COPY_PREVIEW_PURCHASE_DISABLED}</Text> : null}
          </>
        ) : (
          <View style={{ gap: 10, paddingVertical: 12 }}>
            {(offeringsBusy || shownCatalog === "loading" || shownCatalog === "idle") && !err ? (
              <ActivityIndicator color={c.fill} />
            ) : null}
            <Text variant="secondary" center>
              {shownCatalog === "loading" || shownCatalog === "idle"
                ? "Loading plans…"
                : COPY_SUBSCRIPTIONS_CATALOG_RETRY}
            </Text>
            {shownCatalog !== "loading" && shownCatalog !== "idle" ? (
              <Button kind="quiet" label={offeringsBusy ? "Reconnecting…" : "Try again"} onPress={() => void reloadOfferings()} disabled={offeringsBusy} />
            ) : null}
            <Button kind="primary" label="Subscribe" disabled onPress={() => undefined} />
          </View>
        )}

        {err ? (
          <Text variant="secondary" accessibilityRole="alert">
            {err}
          </Text>
        ) : null}

        <Section title="Free and Plus" top={8}>
          <Text variant="rowTitle">Free includes</Text>
          {FREE_POINTS.map((line) => (
            <Text key={line} variant="secondary">· {line}</Text>
          ))}
          <Text variant="rowTitle" style={{ marginTop: 10 }}>Plus adds</Text>
          {PLUS_BENEFITS.map((item, index) => (
            <View key={item.title} style={{ paddingVertical: 12, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.line, flexDirection: "row", gap: 12 }}>
              <Icon name={item.icon} color={c.goldText} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text variant="rowTitle">{item.title}</Text>
                <Text variant="rowSub">{item.body}</Text>
              </View>
            </View>
          ))}
        </Section>

        <Section title="Subscription details" top={8}>
          <Text variant="small">
            Payment is charged to your Apple ID at confirmation. Renewal happens within 24 hours before the period ends unless auto-renew is turned off in Settings.
          </Text>
          <Text variant="small">
            Free trials and introductory periods convert to paid subscriptions unless canceled at least 24 hours before they end, when store rules apply.
          </Text>
          <Text variant="small">
            Manage or cancel in Apple ID subscriptions. Canceling does not delete your DeenNotes account.
          </Text>
        </Section>
      </ScrollView>

      <View style={{ paddingHorizontal: gutter, paddingBottom: 16, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.line, gap: 8 }}>
        <Button kind="quiet" label="Continue with Free" onPress={closeUser} />
        <Button
          kind="text"
          label={busy === "restore" ? "Restoring…" : "Restore purchases"}
          onPress={() => void onRestore()}
          disabled={busy !== null}
          busy={busy === "restore"}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(getLegalTermsUrl())} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text variant="action" tone="emerald">Terms of use</Text>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(getLegalPrivacyUrl())} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text variant="action" tone="emerald">Privacy policy</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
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
