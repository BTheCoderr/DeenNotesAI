import { useState } from "react";
import { Alert } from "react-native";

import { Button } from "../../src/design-system/Button";
import { Text } from "../../src/design-system/Text";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { resetPersonalization } from "../../src/lib/personalization/personalization-storage";
import { DEFAULT_TODAY_DASHBOARD } from "../../src/lib/today-dashboard/dashboard";
import { writeTodayDashboard } from "../../src/lib/today-dashboard/dashboard-storage";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function DataSettingsScreen() {
  const owner = useMobileSession().session?.user.id ?? null;
  const [done, setDone] = useState(false);
  return (
    <SettingsPage title="Local data">
      <Text variant="secondary">Reset personalization for this account on this device. Saved reflections and prayer times stay.</Text>
      <Button
        kind="quiet"
        label="Reset personalization"
        onPress={() => {
          Alert.alert("Reset personalization?", "Recent shortcuts and Today layout return to the defaults for this account.", [
            { text: "Cancel", style: "cancel" },
            {
              text: "Reset",
              onPress: () => {
                void Promise.all([
                  resetPersonalization(owner),
                  writeTodayDashboard(owner, { ...DEFAULT_TODAY_DASHBOARD, order: [...DEFAULT_TODAY_DASHBOARD.order], hidden: [...DEFAULT_TODAY_DASHBOARD.hidden] }),
                ]).then(() => setDone(true));
              },
            },
          ]);
        }}
      />
      {done ? <Text variant="small">Personalization was reset.</Text> : null}
    </SettingsPage>
  );
}
