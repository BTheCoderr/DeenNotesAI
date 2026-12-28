import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert } from "react-native";
import Purchases from "react-native-purchases";

import { COPY_RESTORE_INCOMPLETE, COPY_SUBSCRIPTIONS_UNAVAILABLE } from "../../src/contracts/review-user-copy";
import { Button } from "../../src/design-system/Button";
import { Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { usePremium } from "../../src/hooks/usePremium";
import { plusPaywallHref } from "../../src/lib/purchases/paywall-route";
import { isRevenueCatAvailable } from "../../src/lib/purchases/revenuecat-bootstrap";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

const FREE_BENEFITS = [
  "Quran reading and online listening",
  "Daily prayer times and calendar browsing",
  "Personal notes and reflections",
  "Basic prayer reminders",
];

export default function MembershipSettingsScreen() {
  const router = useRouter();
  const { entitlement, isPremium, purchasesAvailable, restorePurchases, loading } = usePremium();
  const [restoring, setRestoring] = useState(false);
  const [planLabel, setPlanLabel] = useState<string | null>(null);
  const [renewalLabel, setRenewalLabel] = useState<string | null>(null);

  useEffect(() => {
    if (!isPremium || !isRevenueCatAvailable()) return;
    let cancelled = false;
    void Purchases.getCustomerInfo()
      .then((info) => {
        if (cancelled) return;
        const active = Object.values(info.entitlements.active)[0];
        const product = active?.productIdentifier;
        setPlanLabel(product?.includes("year") ? "Annual" : product?.includes("month") ? "Monthly" : product ?? null);
        const expires = active?.expirationDate;
        setRenewalLabel(expires ? `Renews or ends ${new Date(expires).toLocaleDateString()}` : null);
      })
      .catch(() => {
        if (!cancelled) {
          setPlanLabel(null);
          setRenewalLabel(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isPremium]);

  async function restore() {
    if (!purchasesAvailable) {
      Alert.alert("Restore purchases", COPY_SUBSCRIPTIONS_UNAVAILABLE);
      return;
    }
    setRestoring(true);
    try {
      const active = await restorePurchases();
      Alert.alert(active ? "DeenNotes Plus is active" : "No active subscription found", active ? "Your subscription was restored." : "No active Plus entitlement was found for this Apple ID.");
    } catch {
      Alert.alert("Couldn't restore", COPY_RESTORE_INCOMPLETE);
    } finally {
      setRestoring(false);
    }
  }

  const status = loading
    ? "Checking membership…"
    : entitlement === "unknown"
      ? "Membership status is not confirmed."
      : isPremium
        ? "Active Plus membership."
        : "Free membership.";

  return (
    <SettingsPage title="DeenNotes Plus">
      <Section title="Current membership" top={8}>
        <Text variant="secondary">{status}</Text>
        {isPremium && planLabel ? <Text variant="small">Current plan: {planLabel}</Text> : null}
        {isPremium && renewalLabel ? <Text variant="small">{renewalLabel}</Text> : null}
      </Section>
      {!isPremium && entitlement !== "unknown" ? (
        <Section title="Free plan">
          {FREE_BENEFITS.map((line) => (
            <Text key={line} variant="secondary">· {line}</Text>
          ))}
        </Section>
      ) : null}
      {entitlement === "unknown" ? (
        <Section title="Free plan">
          {FREE_BENEFITS.map((line) => (
            <Text key={line} variant="secondary">· {line}</Text>
          ))}
        </Section>
      ) : null}
      {!isPremium ? (
        <Button label="Explore DeenNotes Plus" onPress={() => router.push(plusPaywallHref("general"))} />
      ) : null}
      {isPremium && purchasesAvailable ? (
        <Button kind="quiet" label="Manage subscription" onPress={() => void Linking.openURL("https://apps.apple.com/account/subscriptions")} style={{ marginTop: 8 }} />
      ) : null}
      <Button kind="text" label={restoring ? "Restoring…" : "Restore purchases"} onPress={() => void restore()} />
    </SettingsPage>
  );
}
