import { Linking } from "react-native";

import { Button } from "../../src/design-system/Button";
import { Text } from "../../src/design-system/Text";
import { LEGAL_CONTACT_URL } from "../../src/lib/legal-urls";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function SettingsFeedbackScreen() {
  return (
    <SettingsPage title="Feedback">
      <Text variant="secondary">
        Send bugs, feature ideas, prayer-time surprises, Quran reader or audio issues, subscription or restore
        problems, or thoughts on how DeenNotes should feel.
      </Text>
      <Text variant="secondary" style={{ marginTop: 12 }}>
        The contact form opens in your browser. Describe what you expected and what you saw.
      </Text>
      <Button label="Open contact form" onPress={() => void Linking.openURL(LEGAL_CONTACT_URL).catch(() => {})} style={{ marginTop: 16 }} />
    </SettingsPage>
  );
}
