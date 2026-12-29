import { useEffect, useState } from "react";
import { View } from "react-native";

import { Button, IconButton } from "../../src/design-system/Button";
import { Row } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { DEFAULT_TODAY_DASHBOARD, moveTodaySection, setTodaySectionHidden, TODAY_SECTION_LABELS, type TodayDashboardPrefs } from "../../src/lib/today-dashboard/dashboard";
import { readTodayDashboard, writeTodayDashboard } from "../../src/lib/today-dashboard/dashboard-storage";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function CustomizeTodayScreen() {
  const owner = useMobileSession().session?.user.id ?? null;
  const [prefs, setPrefs] = useState<TodayDashboardPrefs>(DEFAULT_TODAY_DASHBOARD);

  useEffect(() => {
    void readTodayDashboard(owner).then(setPrefs);
  }, [owner]);

  function save(next: TodayDashboardPrefs) {
    setPrefs(next);
    void writeTodayDashboard(owner, next);
  }

  return (
    <SettingsPage title="Arrange Today">
      <Text variant="secondary" style={{ marginBottom: 8 }}>
        Turn on what helps, and put it where you want it.
      </Text>
      {prefs.order.map((id, index) => {
        const hidden = prefs.hidden.includes(id);
        const label = TODAY_SECTION_LABELS[id];
        return (
          <View key={id} style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <Row first={index === 0} kind="switch" title={label} value={!hidden} onPress={() => save(setTodaySectionHidden(prefs, id, !hidden))} />
            </View>
            <IconButton icon="up" iconSize={20} label={`Move ${label} up`} disabled={index === 0} onPress={() => save({ ...moveTodaySection(prefs, id, -1), focus: null })} />
            <IconButton icon="down" iconSize={20} label={`Move ${label} down`} disabled={index === prefs.order.length - 1} onPress={() => save({ ...moveTodaySection(prefs, id, 1), focus: null })} />
          </View>
        );
      })}
      <Button
        kind="text"
        label="Put it back as it was"
        onPress={() => save({ ...DEFAULT_TODAY_DASHBOARD, order: [...DEFAULT_TODAY_DASHBOARD.order], hidden: [...DEFAULT_TODAY_DASHBOARD.hidden] })}
        style={{ marginTop: 16 }}
      />
    </SettingsPage>
  );
}
