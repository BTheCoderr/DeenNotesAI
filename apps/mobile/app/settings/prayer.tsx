import { useRouter } from "expo-router";

import { PrayerSettingsEditor } from "../../src/components/settings/PrayerSettingsEditor";
import { Row } from "../../src/design-system/Row";
import { QIBLA_ROUTE } from "../../src/contracts/nav";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function PrayerSettingsScreen() {
  const router = useRouter();
  return (
    <SettingsPage title="Prayer & worship">
      <PrayerSettingsEditor />
      <Row title="Qibla compass" sub="Direction of the Kaaba from your saved location" onPress={() => router.push(QIBLA_ROUTE)} />
      <Row title="Hijri and Ramadan" sub="Calendar and preparation" onPress={() => router.push("/settings/hijri")} />
    </SettingsPage>
  );
}
