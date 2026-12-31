import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { PurchasesOffering, PurchasesPackage } from "react-native-purchases";
import Purchases, { PACKAGE_TYPE, PURCHASES_ERROR_CODE } from "react-native-purchases";

import {
  type PremiumGateReason,
} from "../../contracts/premium";
import { Button, IconButton } from "../../design-system/Button";
import { Mark } from "../../design-system/Mark";
import {
  COPY_ACCOUNT_CHANGED,
  COPY_NOTHING_TO_RESTORE,
  COPY_PLUS_NOT_ACTIVE,
  COPY_PURCHASE_INCOMPLETE,
  COPY_PURCHASE_PENDING,
  COPY_RESTORE_INCOMPLETE,
  COPY_SUBSCRIPTIONS_UNAVAILABLE,
} from "../../contracts/review-user-copy";
import {
  logProductEvent,
  logTrialSignalsFromCustomerInfo,
} from "../../lib/analytics/mobile-product-events";
import { getLegalPrivacyUrl, getLegalTermsUrl } from "../../lib/purchases/expo-extra";
import { benefitsFor, createImpressionTracker, offeringToShow, paywallVariant, type PaywallPlan, type PaywallVariant, type PlusBenefit } from "../../lib/purchases/paywall-experiment";
import {
  COPY_PREVIEW_PRICING,
  COPY_PREVIEW_PURCHASE_DISABLED,
  DEV_PREVIEW_ANNUAL_PRICE,
  DEV_PREVIEW_MONTHLY_PRICE,
  developmentPreviewOfferingsAllowed,
} from "../../lib/purchases/preview-offerings";
import {
  configureRevenueCatBootstrap,
  isPurchasesConfigured,
  isRevenueCatAvailable,
} from "../../lib/purchases/revenuecat-bootstrap";
import { AccountChanged } from "../../lib/purchases/premium-session";
import { readChosenInterests } from "../../lib/purchases/chosen-interests";
import { PlanOption } from "../../design-system/Lists";
import { Icon } from "../../design-system/Icon";
import { HeaderBar } from "../../design-system/Chrome";
import { ErrorNote, Skeleton } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { usePremium } from "../../hooks/usePremium";
import { SceneTheme, useTheme } from "../../theme/ThemeProvider";

export type PaywallOutcome = "user_closed" | "purchase_completed" | "restore_completed";

export type PremiumPaywallModalProps = {
  visible: boolean;
  reason: PremiumGateReason | null;
  onOutcome: (kind: PaywallOutcome) => void;
  /** Dedicated route presentation. View plans always uses this path. */
  asScreen?: boolean;
};

const PLUS_ADDS: Record<PlusBenefit, string> = {
  record: "Record khutbahs and keep them on this phone",
  offline: "Save recitation audio and listen offline",
  ai: "AI help beyond the five free uses, within a shared daily limit",
};
const SCENE = { standard: null, mihrab: "plusMihrab", journal: "plusJournal" } as const;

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
    const current = offeringToShow(offers);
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
  visible,
}: {
  reason: PremiumGateReason | null;
  onOutcome: (kind: PaywallOutcome) => void;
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
  const { isPremium, loading: premiumLoading, transact } = usePremium();
  /** Set at once, before the screen redraws, so a second tap cannot start a second purchase. */
  const working = useRef(false);
  const [chosen, setChosen] = useState<readonly string[]>([]);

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
    void readChosenInterests().then(setChosen);
  }, []);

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
    if (!pkg || working.current) return;
    working.current = true;
    setBusy(kind === "annual" ? "purchase-year" : "purchase-month");
    setErr(null);
    logProductEvent("purchase_attempt", { plan: kind });
    logProductEvent("purchase_started");
    try {
      const { info, active } = await transact(async () => (await Purchases.purchasePackage(pkg)).customerInfo);
      logProductEvent("purchase_success", { plan: kind, active });
      if (!active) {
        setErr(COPY_PLUS_NOT_ACTIVE);
        return;
      }
      logProductEvent("purchase_completed");
      logTrialSignalsFromCustomerInfo(info, pkg.product.identifier);
      finalize("purchase_completed");
    } catch (e: unknown) {
      const u = e as { userCancelled?: boolean; code?: string };
      if (u?.userCancelled) {
        logProductEvent("purchase_failed", { plan: kind, cancelled: true });
        logProductEvent("purchase_cancelled");
      } else if (u?.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
        // Ask to Buy, or a bank check. The store reports it later, and Plus turns on by itself.
        setErr(COPY_PURCHASE_PENDING);
      } else {
        logProductEvent("purchase_failed", { plan: kind, cancelled: false });
        setErr(e instanceof AccountChanged ? COPY_ACCOUNT_CHANGED : COPY_PURCHASE_INCOMPLETE);
      }
    } finally {
      working.current = false;
      setBusy(null);
    }
  }

  async function onRestore() {
    if (preview || !isRevenueCatAvailable()) {
      setErr(preview ? COPY_PREVIEW_PURCHASE_DISABLED : COPY_SUBSCRIPTIONS_UNAVAILABLE);
      return;
    }
    if (working.current) return;
    working.current = true;
    setBusy("restore");
    setErr(null);
    logProductEvent("restore_attempt", {});
    try {
      const { info, active } = await transact(() => Purchases.restorePurchases());
      logProductEvent("restore_success", { entitled: active });
      if (!active) {
        setErr(COPY_NOTHING_TO_RESTORE);
        return;
      }
      logProductEvent("restore_completed");
      logTrialSignalsFromCustomerInfo(info, null);
      finalize("restore_completed");
    } catch (e) {
      logProductEvent("restore_failed", {});
      setErr(e instanceof AccountChanged ? COPY_ACCOUNT_CHANGED : COPY_RESTORE_INCOMPLETE);
    } finally {
      working.current = false;
      setBusy(null);
    }
  }

  const closeUser = () => {
    settleUserClose(reason, finalize);
    if (!router.canGoBack()) router.replace("/(tabs)");
  };

  const loading = offeringsBusy || shownCatalog === "loading" || shownCatalog === "idle";
  const variant = paywallVariant(offering?.identifier);
  // One plan may be missing from the store. Always act on the one that is really shown.
  const planChoice = planTapped ?? variant.startsOn;
  const plan: PaywallPlan = planChoice === "annual" ? (annualPrice ? "annual" : "monthly") : monthlyPrice ? "monthly" : "annual";
  const planPrice = plan === "annual" ? `${annualPrice} a year` : `${monthlyPrice} a month`;
  const intro = !preview && Boolean((plan === "annual" ? annualPkg : monthlyPkg)?.product.introPrice);
  const line = reason ? REASON_LINE[reason] : undefined;

  function choose(next: PaywallPlan) {
    setPlanTapped(next);
    logProductEvent("subscription_plan_selected", { plan: next });
  }

  return (
    <SceneTheme scene={SCENE[variant.look]}>
      <PlusPage
        variant={variant}
        benefits={benefitsFor(variant, chosen)}
        line={line}
        isPremium={isPremium}
        canShowPlans={canShowPlans}
        loading={loading}
        preview={preview}
        intro={intro}
        err={err}
        busy={busy}
        plan={plan}
        planPrice={planPrice}
        annualPrice={annualPrice}
        monthlyPrice={monthlyPrice}
        choose={choose}
        close={closeUser}
        buy={() => void onBuy(plan)}
        restore={() => void onRestore()}
        reload={() => void reloadOfferings()}
      />
    </SceneTheme>
  );
}

type PageProps = {
  variant: PaywallVariant;
  benefits: readonly PlusBenefit[];
  line?: string;
  isPremium: boolean;
  canShowPlans: boolean;
  loading: boolean;
  preview: boolean;
  intro: boolean;
  err: string | null;
  busy: "purchase-year" | "purchase-month" | "restore" | null;
  plan: PaywallPlan;
  planPrice: string;
  annualPrice?: string;
  monthlyPrice?: string;
  choose: (plan: PaywallPlan) => void;
  close: () => void;
  buy: () => void;
  restore: () => void;
  reload: () => void;
};

/** What is on the page. Its colours come from the theme around it, so each side of the design test is the same page. */
function PlusPage({ variant, benefits, line, isPremium, canShowPlans, loading, preview, intro, err, busy, plan, planPrice, annualPrice, monthlyPrice, choose, close, buy, restore, reload }: PageProps) {
  const { c, gutter, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const centred = variant.look !== "journal";
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {variant.look !== "standard" ? <StatusBar style={isDark ? "light" : "dark"} /> : null}
      <HeaderBar right={<IconButton icon="close" label="Close" onPress={close} />} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 24 }}>
        <View style={{ alignItems: centred ? "center" : "flex-start" }}>
          <Mark height={84} />
          <Text variant="title" center={centred} style={{ marginTop: 14 }}>
            {isPremium ? "You have Plus" : variant.headline}
          </Text>
          {line && !isPremium ? (
            <Text variant="secondary" center={centred} style={{ marginTop: 8 }}>
              {line}
            </Text>
          ) : null}
        </View>
        <View style={{ marginTop: 20, gap: 14 }}>
          {benefits.map((id) => (
            <View key={id} style={{ flexDirection: "row", gap: 14 }}>
              <Icon name="check" color={c.goldText} />
              <Text variant="note" style={{ flex: 1 }}>
                {PLUS_ADDS[id]}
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
            <Button kind="quiet" label="Try again" onPress={reload} />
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
              onPress={buy}
            />
            <Text variant="small" center style={{ marginTop: 8 }}>
              Renews until you cancel in the App Store.
            </Text>
          </>
        ) : null}
        {isPremium ? <Button kind="quiet" label="Manage in the App Store" onPress={() => void Linking.openURL("https://apps.apple.com/account/subscriptions")} /> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
          <FooterLink label={busy === "restore" ? "Restoring…" : "Restore"} role="button" disabled={busy !== null} onPress={restore} />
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
  asScreen = false,
}: PremiumPaywallModalProps) {
  if (asScreen) {
    return (
      <PaywallBody
        visible={visible}
        reason={reason}
        onOutcome={onOutcome}
      />
    );
  }
  return (
    <Modal animationType="slide" visible={visible} presentationStyle="fullScreen" onRequestClose={() => onOutcome("user_closed")}>
      <PaywallBody
        visible={visible}
        reason={reason}
        onOutcome={onOutcome}
      />
    </Modal>
  );
}

export function PremiumPaywallScreen(props: Omit<PremiumPaywallModalProps, "visible" | "asScreen">) {
  return <PremiumPaywallModal {...props} visible asScreen />;
}
