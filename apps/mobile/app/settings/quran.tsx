import { useRouter } from "expo-router";

import { Icon } from "../../src/design-system/Icon";
import { Row } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { useTheme } from "../../src/theme/ThemeProvider";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

/** Hub for Quran-related settings; detailed controls live under `/quran/settings` and Offline Quran. */
export default function QuranSettingsHubScreen() {
  const router = useRouter();
  const { c } = useTheme();

  return (
    <SettingsPage title="Reading & translation">
      <Text variant="secondary">
        Tune translation language, tafsir depth, narration, immersive reading, and careful audio downloads.
      </Text>
      <Row
        first
        title="Reading & translation"
        sub="Language, immersion, Ramadan pacing cues"
        leading={<Icon name="book" color={c.emerald} />}
        onPress={() => router.push("/quran/settings")}
      />
      <Row
        title="Reciter & audio quality"
        sub="Choose narration and caching guardrails"
        leading={<Icon name="play" color={c.emerald} />}
        onPress={() => router.push("/quran/settings")}
      />
      <Row
        title="Offline Quran cache"
        sub="How many surahs stay reverently on-device"
        leading={<Icon name="scroll" color={c.emerald} />}
        onPress={() => router.push("/settings/offline")}
      />
    </SettingsPage>
  );
}