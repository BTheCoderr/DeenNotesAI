import { Pressable, View } from "react-native";

import type { QuranReadingModeId } from "../../types/quran-reading";
import { Text } from "../../design-system/Text";
import { useTheme } from "../../theme/ThemeProvider";

const MODES: { id: QuranReadingModeId; title: string; hint: string }[] = [
  { id: "continueReading", title: "Continue reading", hint: "Return to where you paused." },
  { id: "singleAyah", title: "Single ayah", hint: "Sit with one verse at a time." },
  { id: "ayahRange", title: "Ayah range", hint: "A stretch within a surah." },
  { id: "fullSurah", title: "Full surah", hint: "The whole chapter, unhurried." },
  { id: "juz", title: "Juz / part", hint: "Start at your chosen thirtieth." },
  { id: "fullQuran", title: "Full Quran", hint: "Begin from Al-Fatiha; progress saves as you go." },
];

type Props = {
  selected?: QuranReadingModeId | null;
  onSelectMode: (m: QuranReadingModeId) => void;
};

export function QuranReadingModePicker({ selected, onSelectMode }: Props) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <Text variant="heading">How would you like to read?</Text>
      <Text variant="secondary">Choose a pace. Progress stays on this device between sessions.</Text>
      {MODES.map((m) => {
        const active = selected === m.id;
        return (
          <Pressable
            key={m.id}
            onPress={() => onSelectMode(m.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={m.title}
            style={{ minHeight: 56, paddingVertical: 12, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: active ? c.mint : "transparent" }}
          >
            <Text variant="rowTitle" tone={active ? "emerald" : "ink"}>{m.title}</Text>
            <Text variant="rowSub">{m.hint}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
