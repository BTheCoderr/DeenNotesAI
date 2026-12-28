import { useEffect, useState } from "react";
import { Linking, Switch, View } from "react-native";

import { P, SettingsDocScreen } from "../../src/components/settings/SettingsDocScreen";
import { Button } from "../../src/design-system/Button";
import { Row } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { CANONICAL_SITE_ORIGIN, LEGAL_PRIVACY_URL } from "../../src/lib/legal-urls";
import { hasAnalyticsConsent, setAnalyticsConsent } from "../../src/lib/analytics/analytics-consent";
import { maybeLogRetentionDailyOpen } from "../../src/lib/analytics/retention-daily";
import { isProductAnalyticsConfigured } from "../../src/lib/sentry/mobile";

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
    <SettingsDocScreen title="Privacy">
      <P>In short, DeenNotes is built to respect your worship and your data:</P>
      <P>• Account details if you sign in (for example email via our auth provider).</P>
      <P>• Reflections and notes you create or sync.</P>
      <P>• Prayer preferences and the location choice you save for timings.</P>
      <P>• Purchase status through Apple and RevenueCat (we do not receive your full card number).</P>
      <P>• We do not sell personal data or use it for ad profiles.</P>
      {isProductAnalyticsConfigured() ? (
        <View style={{ gap: 8 }}>
          <P>
            Optional usage counts are off by default. They help us understand onboarding, general app use and purchase
            flows. We do not include account IDs, note contents, precise location or religious activity details.
            Turning this off stops future product reports, not previously sent counts.
          </P>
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
      <P>
        Qur&apos;ān passages, reflections, and reminders should be treated as private — share them only in ways you
        intend.
      </P>
      <P>
        A fuller policy may live on our site as the product grows; the lines above are the TestFlight summary we stand
        behind today.
      </P>
      <View style={{ gap: 10, marginTop: 8 }}>
        <Button
          kind="quiet"
          label="Privacy policy on the web"
          onPress={() => void Linking.openURL(LEGAL_PRIVACY_URL).catch(() => {})}
        />
        <Button
          kind="quiet"
          label="Open DeenNotes home"
          onPress={() => void Linking.openURL(CANONICAL_SITE_ORIGIN).catch(() => {})}
        />
      </View>
    </SettingsDocScreen>
  );
}