import { useRouter } from "expo-router";

import { Button } from "../../src/design-system/Button";
import { Text } from "../../src/design-system/Text";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function WidgetSettingsScreen() {
  const router = useRouter();
  return (
    <SettingsPage title="Home screen widgets">
      <Text variant="secondary">
        Home screen widgets are not part of this version. Prayer countdowns on the Lock Screen stay optional in Notifications and Live Activities.
      </Text>
      <Button
        kind="quiet"
        label="Open Live Activity settings"
        onPress={() => router.push("/settings/notifications")}
        style={{ marginTop: 16 }}
      />
    </SettingsPage>
  );
}
