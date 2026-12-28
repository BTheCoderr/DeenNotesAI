import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Button } from "../../src/design-system/Button";
import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { readMobilePrayerLocationPrefs, writeMobilePrayerLocationPrefs } from "../../src/lib/mobile-prayer-prefs";
import { bumpPrayerNotificationSchedule } from "../../src/lib/notifications/prayer-schedule-signal";
import { writeStoredSegment } from "../../src/lib/tab-segment-storage";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

const ADJUSTMENTS = [-2, -1, 0, 1, 2] as const;

export default function HijriRamadanSettingsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [adjustment, setAdjustment] = useState(0);

  useEffect(() => {
    void readMobilePrayerLocationPrefs().then((prefs) => setAdjustment(prefs?.adjustment ?? 0));
  }, []);

  return (
    <SettingsPage title="Hijri and Ramadan">
      <Text variant="secondary">
        Calculated dates can differ from local moon sighting. Follow your community when they differ.
      </Text>
      <Section title="Hijri adjustment" top={16}>
        {ADJUSTMENTS.map((value, index) => (
          <Row
            key={value}
            first={index === 0}
            kind="choice"
            title={value === 0 ? "No adjustment" : `${value > 0 ? "+" : ""}${value} day`}
            selected={adjustment === value}
            onPress={() => {
              setAdjustment(value);
              void writeMobilePrayerLocationPrefs({ adjustment: value }).then(async () => {
                bumpPrayerNotificationSchedule();
                await queryClient.invalidateQueries({ queryKey: ["prayer"] });
              });
            }}
          />
        ))}
      </Section>
      <View style={{ marginTop: 20, gap: 10 }}>
        <Button label="Open preparation plan" onPress={() => router.push("/ramadan-prep")} />
        <Button
          kind="quiet"
          label="Open Ramadan companion"
          onPress={() => {
            void writeStoredSegment("prayer", "ramadan").then(() => router.dismissTo("/(tabs)/prayer"));
          }}
        />
      </View>
    </SettingsPage>
  );
}
