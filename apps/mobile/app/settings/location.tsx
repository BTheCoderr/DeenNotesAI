import { PrayerSettingsEditor } from "../../src/components/settings/PrayerSettingsEditor";
import { Text } from "../../src/design-system/Text";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function LocationSettingsScreen() {
  return (
    <SettingsPage title="Location">
      <Text variant="secondary">
        Prayer times use the city or precise location you save here. Nothing is shared beyond what your device already allows.
      </Text>
      <PrayerSettingsEditor />
    </SettingsPage>
  );
}
