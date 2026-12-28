import { useRouter } from "expo-router";
import { View } from "react-native";

import { Button } from "../../src/design-system/Button";
import { Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { usePremium } from "../../src/hooks/usePremium";
import { usePremiumFeatureFlags } from "../../src/hooks/usePremiumFeatureFlags";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function HijriRamadanSettingsScreen() {
  const router = useRouter();
  const { openPaywall } = usePremium();
  const { canUseRamadanPlannerSurfaces } = usePremiumFeatureFlags();
  const unlocked = canUseRamadanPlannerSurfaces;

  return (
    <SettingsPage title="Hijri & Ramadan">
      <Text variant="secondary">
        {unlocked
          ? "Gentle Ramadan overlays, tarawīh-friendly language, and month-aware cues stay beside your prayer planner — oriented around humility, not scorekeeping."
          : "Seasonal guidance and overlays on mobile stay curated for DeenNotes Plus subscribers so we can steward month-aware copy without rush."}
      </Text>
      {unlocked ? (
        <Section title="Prayer tab" top={20}>
          <Text variant="secondary">
            Open the Prayer tab → Ramadan segment to see tonight-focused copy and timelines that respect where you are in
            the month.
          </Text>
        </Section>
      ) : null}
      <View style={{ marginTop: 24, gap: 10 }}>
        <Button label={unlocked ? "Open preparation plan" : "Open free preparation plan"} onPress={() => router.push("/ramadan-prep")} />
        {!unlocked ? (
          <Button kind="quiet" label="Explore Plus timetable" onPress={() => openPaywall("ramadan_planning")} />
        ) : null}
        <Button kind="quiet" label="Open Prayer tab" onPress={() => router.push("/(tabs)/prayer")} />
      </View>
    </SettingsPage>
  );
}