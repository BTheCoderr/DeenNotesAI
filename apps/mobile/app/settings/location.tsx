import { useRouter } from "expo-router";
import { View } from "react-native";

import { Button } from "../../src/design-system/Button";
import { Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function LocationSettingsScreen() {
  const router = useRouter();

  return (
    <SettingsPage title="Location for prayer">
      <Text variant="secondary">
        DeenNotes uses your city-level position to suggest ṣalāh times. Nothing is shared beyond what your device
        already allows for location services.
      </Text>
      <Section title="On this device" top={20}>
        <Text variant="secondary">
          Enable precise location in iOS Settings if times feel off, or set a manual city inside the Prayer tab when
          you prefer not to share GPS.
        </Text>
      </Section>
      <View style={{ marginTop: 20 }}>
        <Button label="Adjust in Prayer" onPress={() => router.push("/(tabs)/prayer")} />
      </View>
    </SettingsPage>
  );
}