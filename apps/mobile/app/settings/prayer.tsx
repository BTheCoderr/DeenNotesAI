import { useRouter } from "expo-router";
import { View } from "react-native";

import { usePrayerToday } from "../../src/api/hooks/usePrayerToday";
import { NextPrayerCard } from "../../src/components/prayer/NextPrayerCard";
import { Button } from "../../src/design-system/Button";
import { Row } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { QIBLA_ROUTE } from "../../src/contracts/nav";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function PrayerSettingsHubScreen() {
  const router = useRouter();
  const { data, error, isLoading } = usePrayerToday();
  const payload = data && "ok" in data && data.ok ? data : null;

  return (
    <SettingsPage title="Prayer preferences">
      <Text variant="secondary">
        Quiet times, calculation method, location, and humble nudges before each ṣalāh stay on the Prayer tab.
      </Text>
      <Button label="Open Prayer tab" onPress={() => router.push("/(tabs)/prayer")} />
      <Row
        first
        title="Qibla compass"
        sub="Direction of the Kaaba from your saved location"
        onPress={() => router.push(QIBLA_ROUTE)}
      />
      <NextPrayerCard
        data={payload}
        loading={isLoading}
        error={error}
        onManageReminders={() => router.push("/(tabs)/prayer")}
      />
      <View style={{ marginTop: 8 }}>
        <Text variant="small">Open Prayer → Preferences for calculation method, location, and reminders.</Text>
      </View>
    </SettingsPage>
  );
}