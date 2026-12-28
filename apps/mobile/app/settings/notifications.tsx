import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";

import { PrayerReminderPrefs } from "../../src/components/PrayerReminderPrefs";
import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { usePremium } from "../../src/hooks/usePremium";
import { usePremiumFeatureFlags } from "../../src/hooks/usePremiumFeatureFlags";
import { readLiveActivityPrefs, writeLiveActivityPrefs, type LiveActivityPrefs } from "../../src/lib/live-activity/prefs";
import { liveActivitySupport } from "../../src/lib/live-activity/runtime";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function NotificationsSettingsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const owner = useMobileSession().session?.user.id ?? null;
  const { openPaywall } = usePremium();
  const { canUseAdvancedPrayerReminders } = usePremiumFeatureFlags();
  const [prefs, setPrefs] = useState<LiveActivityPrefs | null>(null);
  const support = liveActivitySupport();

  useEffect(() => {
    void readLiveActivityPrefs(owner).then(setPrefs);
  }, [owner]);

  async function toggle(key: "iftar" | "fajr" | "nextPrayer") {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    await writeLiveActivityPrefs(owner, next);
  }

  return (
    <SettingsPage title="Notifications and Live Activities">
      <Section title="Prayer reminders" top={8}>
        <PrayerReminderPrefs
          advancedUnlocked={canUseAdvancedPrayerReminders}
          onRequestAdvanced={() => openPaywall("advanced_prayer_reminders")}
          onAfterChange={() => {
            void queryClient.invalidateQueries({ queryKey: ["prayer"] });
          }}
        />
      </Section>
      <Section title="Lock Screen countdowns">
        <Text variant="secondary">{support.explanation}</Text>
        <Text variant="small">Countdowns stay off until you turn them on. They never include reflections or notes.</Text>
        <Row first kind="switch" title="Iftar countdown" value={Boolean(prefs?.iftar)} onPress={() => void toggle("iftar")} />
        <Row kind="switch" title="Fajr countdown" value={Boolean(prefs?.fajr)} onPress={() => void toggle("fajr")} />
        <Row kind="switch" title="Next prayer countdown" value={Boolean(prefs?.nextPrayer)} onPress={() => void toggle("nextPrayer")} />
      </Section>
      <Row title="Reflection reminders" sub="Gentle return notes" onPress={() => router.push("/settings/continuity-preferences")} />
      <Row title="Home screen widgets" sub="Not available in this version" onPress={() => router.push("/settings/widget")} />
    </SettingsPage>
  );
}
