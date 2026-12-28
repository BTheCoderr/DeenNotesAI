import { useRouter } from "expo-router";
import { View } from "react-native";

import { Button } from "../../src/design-system/Button";
import { Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function RecordingsHubScreen() {
  const router = useRouter();

  return (
    <SettingsPage title="Khutbah recordings">
      <Text variant="secondary">
        Audio you capture stays on this phone until you delete it locally. Reflections crafted from recordings sync when
        you sign in, without uploading raw audio.
      </Text>
      <View style={{ marginTop: 16 }}>
        <Button label="Open recordings library" onPress={() => router.push("/recordings")} />
      </View>
      <Section title="New capture" top={24}>
        <Text variant="secondary">
          Need a fresh capture? From Reflect → New reflection → Record khutbah, or tap the recorder from the compose
          flow.
        </Text>
      </Section>
    </SettingsPage>
  );
}