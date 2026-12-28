import { useFocusEffect } from "expo-router/react-navigation";
import { useCallback, useState } from "react";

import type { ContinuityPreferencesV1 } from "../../src/contracts/continuity-preferences";
import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import {
  readContinuityPreferences,
  writeContinuityPreferences,
} from "../../src/lib/continuity-prefs-storage";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function ContinuityPreferencesScreen() {
  const [prefs, setPrefs] = useState<ContinuityPreferencesV1 | null>(null);

  const load = useCallback(async () => {
    setPrefs(await readContinuityPreferences());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function patch(next: Partial<ContinuityPreferencesV1>) {
    if (!prefs) return;
    const merged: ContinuityPreferencesV1 = { ...prefs, ...next, schemaVersion: 1 };
    setPrefs(merged);
    await writeContinuityPreferences(next);
    void load();
  }

  return (
    <SettingsPage title="Reflection continuity">
      {!prefs ? (
        <Text variant="secondary">Gathering your saved preferences…</Text>
      ) : (
        <>
          <Text variant="secondary">
            Continuity stays local. There are no streaks or penalties for time away.
          </Text>
          <Section title="Today" top={16}>
            <Row
              first
              kind="switch"
              title="You returned today"
              sub="A quiet note on Today when you open the app."
              value={prefs.showReturnToday}
              onPress={() => void patch({ showReturnToday: !prefs.showReturnToday })}
            />
            <Row
              kind="switch"
              title="Reflection timing recap"
              sub="A calm reminder of when you last wrote, without rush."
              value={prefs.showLastReflectionRecap}
              onPress={() => void patch({ showLastReflectionRecap: !prefs.showLastReflectionRecap })}
            />
            <Row
              kind="switch"
              title="Minimal phrasing"
              sub="Shorter copy when you prefer less warmth."
              value={prefs.preferMinimalCopy}
              onPress={() => void patch({ preferMinimalCopy: !prefs.preferMinimalCopy })}
            />
          </Section>
        </>
      )}
    </SettingsPage>
  );
}
