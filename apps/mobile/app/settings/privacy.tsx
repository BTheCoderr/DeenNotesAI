import { useEffect, useState } from "react";
import { Linking, View } from "react-native";

import { Button } from "../../src/design-system/Button";
import { Row } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { CANONICAL_SITE_ORIGIN, LEGAL_PRIVACY_URL } from "../../src/lib/legal-urls";
import { hasAnalyticsConsent, setAnalyticsConsent } from "../../src/lib/analytics/analytics-consent";
import { maybeLogRetentionDailyOpen } from "../../src/lib/analytics/retention-daily";
import { isProductAnalyticsConfigured } from "../../src/lib/sentry/mobile";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function SettingsPrivacyScreen() {
  const [allowed, setAllowed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    void hasAnalyticsConsent().then(setAllowed);
  }, []);
  async function toggle(value: boolean) {
    setBusy(true);
    setError(false);
    try {
      await setAnalyticsConsent(value);
      setAllowed(value);
      if (value) void maybeLogRetentionDailyOpen();
    } catch {
      setAllowed(false);
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <SettingsPage title="Privacy">
      <View style={{ gap: 12 }}>
        <Text variant="secondary">In short, DeenNotes is built to respect your worship and your data:</Text>
        <Text variant="secondary">Account details if you sign in, for example email via our auth provider.</Text>
        <Text variant="secondary">Reflections and notes you create or sync.</Text>
        <Text variant="secondary">Prayer preferences and the location choice you save for timings.</Text>
        <Text variant="secondary">Purchase status through Apple. We do not receive your full card number.</Text>
        <Text variant="secondary">We do not sell personal data or use it for ad profiles.</Text>
        {isProductAnalyticsConfigured() ? (
          <View style={{ gap: 8 }}>
            <Text variant="secondary">
              Optional usage counts are off by default. They help us understand onboarding, general app use and purchase
              flows. We do not include account IDs, note contents, precise location or religious activity details.
              Turning this off stops future product reports, not previously sent counts.
            </Text>
            <Row
              first
              kind="switch"
              title="Share optional usage counts"
              value={allowed}
              disabled={busy}
              onPress={() => void toggle(!allowed)}
            />
            {error ? <Text variant="small" tone="red">Could not save preference. Sharing is off for now.</Text> : null}
          </View>
        ) : null}
        <Text variant="secondary">
          Qur&apos;ān passages, reflections, and reminders should be treated as private — share them only in ways you
          intend.
        </Text>
        <Text variant="secondary">The privacy policy on our site has the full detail. The lines above are the summary we stand behind.</Text>
        <Button kind="quiet" label="Privacy policy on the web" onPress={() => void Linking.openURL(LEGAL_PRIVACY_URL).catch(() => {})} />
        <Button kind="quiet" label="Open DeenNotes home" onPress={() => void Linking.openURL(CANONICAL_SITE_ORIGIN).catch(() => {})} />
      </View>
    </SettingsPage>
  );
}
