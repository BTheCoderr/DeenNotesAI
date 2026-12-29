import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { Segmented } from "../../src/design-system/Fields";
import { Icon } from "../../src/design-system/Icon";
import { Mark } from "../../src/design-system/Mark";
import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { useMobileAppearanceControl } from "../../src/hooks/useMobileAppearance";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { usePremium } from "../../src/hooks/usePremium";
import { hasAiReflectionConsent } from "../../src/lib/ai-consent";
import { readMobilePrayerLocationPrefs } from "../../src/lib/mobile-prayer-prefs";
import { readMobileQuranPrefs } from "../../src/lib/mobile-quran-prefs";
import { CALCULATION_METHOD_OPTIONS } from "../../src/lib/prayer/prayer-methods";
import { readMobileReminderPrefs } from "../../src/lib/prayer-reminder-storage";
import { plusPaywallHref } from "../../src/lib/purchases/paywall-route";
import { readRecitersSnapshot } from "../../src/lib/reciters-snapshot-storage";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";
import { useTheme } from "../../src/theme/ThemeProvider";

type Summary = { place: string; times: string; reciter: string; ai: boolean };

async function readSummary(): Promise<Summary> {
  const [place, reminders, quran, reciters, ai] = await Promise.all([
    readMobilePrayerLocationPrefs(),
    readMobileReminderPrefs(),
    readMobileQuranPrefs(),
    readRecitersSnapshot(),
    hasAiReflectionConsent(),
  ]);
  const on = Object.values(reminders.prayers).filter(Boolean).length;
  const method = CALCULATION_METHOD_OPTIONS.find((row) => row.id === (place?.method ?? 2))?.label.split(" (")[0]?.split(",")[0];
  const reciter = reciters?.items.find((row) => String(row.id) === quran.reciterId);
  return {
    place: place?.locationMode === "device" ? "Your current location" : place?.city.trim() || "Not chosen",
    times: `${method}, ${on ? `${on} ${on === 1 ? "reminder" : "reminders"} on` : "no reminders"}`,
    reciter: reciter?.reciterName ?? reciter?.translatedName ?? "Reciter and saved audio",
    ai,
  };
}

export default function SettingsIndexScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const auth = useMobileSession();
  const { isPremium } = usePremium();
  const { appearance, setAppearance } = useMobileAppearanceControl();
  const [summary, setSummary] = useState<Summary | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void readSummary().then((next) => {
        if (active) setSummary(next);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const signedIn = Boolean(auth.session);
  return (
    <SettingsPage title="Settings" root>
      <Row first leading={<Icon name="person" color={c.goldText} />} title={signedIn ? "Your account" : "Create an account or sign in"} sub={signedIn ? (auth.session?.user.email ?? "Signed in") : "Optional. Includes five free AI reflections"} onPress={() => router.push("/settings/account")} />
      <Row
        leading={
          <View style={{ width: 24, alignItems: "center" }}>
            <Mark height={27} />
          </View>
        }
        title="DeenNotes Plus"
        sub={isPremium ? "Active" : "Offline recitation and more"}
        onPress={() => router.push(plusPaywallHref("general"))}
      />
      <Section title="Prayer" top={22}>
        <Row first leading={<Icon name="pin" color={c.goldText} />} title="Location" sub={summary?.place ?? " "} onPress={() => router.push("/settings/location")} />
        <Row leading={<Icon name="bell" color={c.goldText} />} title="Times and reminders" sub={summary?.times ?? " "} onPress={() => router.push("/settings/prayer")} />
      </Section>
      <Section title="Reading" top={22}>
        <Row first leading={<Icon name="book" color={c.goldText} />} title="Text and translation" sub="Size, translation and focus" onPress={() => router.push("/settings/quran")} />
        <Row leading={<Icon name="sound" color={c.goldText} />} title="Recitation and downloads" sub={summary?.reciter ?? " "} onPress={() => router.push("/settings/recitation")} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.line }}>
          <Text variant="rowTitle">Appearance</Text>
          <View style={{ flex: 1 }}>
            <Segmented
              label="Appearance"
              value={appearance}
              onChange={setAppearance}
              options={[
                { id: "light", label: "Light" },
                { id: "dark", label: "Dark" },
                { id: "auto", label: "iPhone" },
              ]}
            />
          </View>
        </View>
      </Section>
      <Section title="DeenNotes" top={22}>
        <Row first leading={<Icon name="lock" color={c.goldText} />} title="Privacy and AI" sub={summary ? (summary.ai ? "AI help is on" : "AI help is off") : " "} onPress={() => router.push("/settings/privacy")} />
        <Row leading={<Icon name="help" color={c.goldText} />} title="Help and about" onPress={() => router.push("/settings/help")} />
      </Section>
    </SettingsPage>
  );
}
