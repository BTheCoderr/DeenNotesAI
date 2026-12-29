import { CityPicker } from "../../src/components/prayer/CityPicker";
import { Text } from "../../src/design-system/Text";
import { showToast } from "../../src/lib/toast";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function LocationSettingsScreen() {
  return (
    <SettingsPage title="Location">
      <Text variant="secondary" style={{ marginBottom: 14 }}>
        Used for prayer times and the Qibla.
      </Text>
      <CityPicker onChosen={({ label }) => showToast(`Prayer times now use ${label}`)} />
    </SettingsPage>
  );
}
