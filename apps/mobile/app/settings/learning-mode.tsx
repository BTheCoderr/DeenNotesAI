import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import {
  DEFAULT_LEARNING_MODE,
  LEARNING_MODE_DISCLAIMER,
  type LearningModePreferences,
} from "../../src/contracts/learning-mode";
import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { readLearningMode, writeLearningMode } from "../../src/lib/learning-mode-storage";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function LearningModeSettingsScreen() {
  const [prefs, setPrefs] = useState<LearningModePreferences>(DEFAULT_LEARNING_MODE);

  const load = useCallback(async () => {
    setPrefs(await readLearningMode());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function onToggle(enabled: boolean) {
    const next = await writeLearningMode({ enabled });
    setPrefs(next);
  }

  return (
    <SettingsPage title="Learning mode">
      <Text variant="secondary">
        Learning mode uses gentler language across Today and Salah Planner — helpful if you are new to Islam or prefer
        less Arabic-heavy copy.
      </Text>
      <Row
        first
        kind="switch"
        title="Learning mode"
        sub="Beginner-friendly explanations and softer prompts"
        value={prefs.enabled}
        onPress={() => void onToggle(!prefs.enabled)}
      />
      <View
        style={{
          marginTop: 20,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: "rgba(201,164,92,0.35)",
          backgroundColor: "rgba(201,164,92,0.08)",
          padding: 14,
          gap: 6,
        }}
      >
        <Text variant="small" tone="goldText">
          Important
        </Text>
        <Text variant="secondary">{LEARNING_MODE_DISCLAIMER}</Text>
      </View>
      <Section title="What changes" top={24}>
        <Text variant="secondary">• Salah Planner uses simpler task and reflection copy</Text>
        <Text variant="secondary">• Today tab planner card uses gentler language</Text>
        <Text variant="secondary">• Core prayer times and Quran reading stay the same</Text>
      </Section>
      <Section title="What stays the same" top={20}>
        <Text variant="secondary">• Prayer reminders and Adhan options</Text>
        <Text variant="secondary">• Quran reading, recitation, and translations</Text>
        <Text variant="secondary">• Reflection capture and sign-in sync</Text>
      </Section>
    </SettingsPage>
  );
}