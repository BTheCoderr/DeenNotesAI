import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { Linking } from "react-native";

import { Row, Section } from "../../src/design-system/Row";
import { ErrorNote } from "../../src/design-system/Status";
import { Text } from "../../src/design-system/Text";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { grantAiReflectionConsent, hasAiReflectionConsent, revokeAiReflectionConsent } from "../../src/lib/ai-consent";
import { hasAnalyticsConsent, setAnalyticsConsent, usesPostHog } from "../../src/lib/analytics/analytics-consent";
import { maybeLogRetentionDailyOpen } from "../../src/lib/analytics/retention-daily";
import { LEGAL_PRIVACY_URL } from "../../src/lib/legal-urls";
import { allNotesAsText } from "../../src/lib/notes/export";
import { isProductAnalyticsConfigured } from "../../src/lib/analytics/usage-counts";
import { showToast } from "../../src/lib/toast";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function PrivacySettingsScreen() {
  const auth = useMobileSession();
  const [ai, setAi] = useState(false);
  const [counts, setCounts] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void hasAiReflectionConsent().then(setAi);
    void hasAnalyticsConsent().then(setCounts);
  }, []);

  async function change(next: boolean, save: () => Promise<void>, show: (value: boolean) => void) {
    setBusy(true);
    setError("");
    try {
      await save();
      show(next);
    } catch {
      setError("That choice did not save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copyNotes() {
    try {
      const { text, count } = await allNotesAsText(auth.session?.user.id ?? null);
      if (!count) return showToast("There are no notes on this phone yet");
      await Clipboard.setStringAsync(text);
      showToast(`${count} ${count === 1 ? "note" : "notes"} copied`);
    } catch {
      showToast("Your notes were not copied. Please try again.");
    }
  }

  return (
    <SettingsPage title="Privacy and AI">
      <Text variant="note" style={{ marginBottom: 12 }}>
        Ayah notes, personal notes and recordings stay on this phone. AI sees your words only when you ask it to.
      </Text>
      <Row
        first
        kind="switch"
        title="AI help"
        sub="When you ask, your words go to Groq, the AI service we use. It does not give rulings."
        value={ai}
        disabled={busy}
        onPress={() => void change(!ai, ai ? revokeAiReflectionConsent : grantAiReflectionConsent, setAi)}
      />
      {isProductAnalyticsConfigured() ? (
        <Row
          kind="switch"
          title="Share usage counts"
          sub={usesPostHog
            ? "Send counts through DeenNotes to PostHog. No notes, account IDs, location or worship details. Switch off anytime."
            : "Share counts with Sentry. Never your notes, account, location or worship."}
          value={counts}
          disabled={busy}
          onPress={() =>
            void change(!counts, () => setAnalyticsConsent(!counts), (next) => {
              setCounts(next);
              if (next) void maybeLogRetentionDailyOpen();
            })
          }
        />
      ) : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <Section top={14}>
        <Row title="Copy all my notes" sub={auth.session ? "The ones on this phone. Reflections in your account are separate." : "Paste them anywhere you like"} trailing={null} onPress={() => void copyNotes()} />
        <Row title="Privacy policy" onPress={() => void Linking.openURL(LEGAL_PRIVACY_URL).catch(() => showToast("The page did not open"))} />
      </Section>
    </SettingsPage>
  );
}
