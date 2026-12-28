import { Text } from "../../src/design-system/Text";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function SettingsFoldersScreen() {
  return (
    <SettingsPage title="Folders">
      <Text variant="secondary">
        Reflections stay in one library on the Reflect tab, ordered by date. Signed-in reflections stay with your account.
      </Text>
    </SettingsPage>
  );
}
