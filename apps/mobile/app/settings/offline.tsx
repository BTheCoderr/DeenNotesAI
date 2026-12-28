import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import {
  OFFLINE_CACHE_SURAH_MAX,
  OFFLINE_CACHE_SURAH_MIN,
  type OfflineReadingPreferencesV1,
} from "../../src/contracts/offline-reading-preferences";
import { NoteInput } from "../../src/design-system/Fields";
import { Row, Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import {
  readOfflineReadingPreferences,
  writeOfflineReadingPreferences,
} from "../../src/lib/offline-reading-prefs-storage";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function OfflineQuranPreferencesScreen() {
  const router = useRouter();
  const [prefs, setPrefs] = useState<OfflineReadingPreferencesV1 | null>(null);

  const load = useCallback(async () => {
    setPrefs(await readOfflineReadingPreferences());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function patch(next: Partial<OfflineReadingPreferencesV1>) {
    if (!prefs) return;
    setPrefs({ ...prefs, ...next, schemaVersion: 1 });
    await writeOfflineReadingPreferences(next);
    void load();
  }

  if (!prefs) {
    return (
      <SettingsPage title="Offline reading">
        <Text variant="secondary">Gathering your saved preferences…</Text>
      </SettingsPage>
    );
  }

  return (
    <SettingsPage title="Offline reading">
      <Text variant="secondary">
        We quietly cache verses for surahs you actually open — enough for transit and widgets, not the entire mushaf
        yet.
      </Text>
      <Row
        first
        title="Listening, reciter & translation"
        sub="Opens Quran preferences"
        onPress={() => router.push("/quran/settings")}
      />
      <Section title="Surah cache" top={24}>
        <Row
          first
          kind="switch"
          title="Cache recent surahs"
          sub="Turn off if you prefer only live network reads."
          value={prefs.cacheEnabled}
          onPress={() => void patch({ cacheEnabled: !prefs.cacheEnabled })}
        />
        <View style={{ marginTop: 14, gap: 8 }}>
          <Text variant="small" tone="goldText">
            Max surahs retained ({OFFLINE_CACHE_SURAH_MIN}–{OFFLINE_CACHE_SURAH_MAX})
          </Text>
          <NoteInput
            label="Max cached surahs"
            keyboardType="number-pad"
            defaultValue={String(prefs.maxCachedSurahs)}
            onEndEditing={(e) => {
              const n = Number(e.nativeEvent.text.trim());
              if (!Number.isFinite(n)) return;
              void patch({ maxCachedSurahs: Math.trunc(n) });
            }}
            minHeight={48}
          />
          <Text variant="small">Oldest touch drops first when space is tight.</Text>
        </View>
      </Section>
      <View style={{ marginTop: 24, opacity: prefs.cacheEnabled ? 1 : 0.65, gap: 4 }}>
        <Text variant="small" tone="goldText">
          Practice note
        </Text>
        <Text variant="secondary">
          Surahs you revisit build the richest offline layer for daily glance and continue-reading previews.
        </Text>
      </View>
    </SettingsPage>
  );
}