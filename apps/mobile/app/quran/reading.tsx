import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { QuranReadingModePicker } from "../../src/components/quran/QuranReadingModePicker";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { useChapters } from "../../src/api/hooks/useChapters";
import { Button } from "../../src/design-system/Button";
import { NoteInput } from "../../src/design-system/Fields";
import { Text } from "../../src/design-system/Text";
import { getJuzFirstAyah } from "../../src/lib/quran/juz-meta";
import { persistHubSelection, resolveContinueReadingPosition } from "../../src/services/quranReadingService";
import type { QuranReadingModeId } from "../../src/types/quran-reading";
import { useTheme } from "../../src/theme/ThemeProvider";

const LABELS: Record<QuranReadingModeId, string> = {
  continueReading: "Continue reading • where you paused",
  singleAyah: "Single ayah • focused",
  ayahRange: "Ayah range",
  fullSurah: "Full surah • unhurried",
  juz: "Juz / part • guided start",
  fullQuran: "Whole Qur’an rhythm • blessed khatm",
};

function QuranReadingHubInner() {
  const router = useRouter();
  const { c, gutter } = useTheme();
  const { data: chData } = useChapters();
  const chapters = useMemo(() => chData?.chapters ?? [], [chData?.chapters]);

  const [mode, setMode] = useState<QuranReadingModeId>("fullSurah");
  const [surahPick, setSurahPick] = useState<string>("1");
  const [startAyah, setStartAyah] = useState<string>("1");
  const [endAyah, setEndAyah] = useState<string>("7");
  const [juzNum, setJuzNum] = useState<string>("1");

  const surahChoices = useMemo(() => [...chapters].sort((a, b) => a.id - b.id), [chapters]);

  function safeSurahId(): number | null {
    const n = Number(surahPick);
    return Number.isFinite(n) ? Math.min(114, Math.max(1, Math.trunc(n))) : null;
  }

  async function handleContinueReading() {
    await persistHubSelection({ mode: "continueReading", selectedRange: null });
    const pos = await resolveContinueReadingPosition();
    if (!pos) {
      Alert.alert(
        "No saved position yet",
        "Open a surah reader and pause on a verse — we keep that gentle spot on-device.",
      );
      return;
    }
    router.push(`/quran/${pos.surahId}?ayahStart=${pos.ayah}&mode=continueReading`);
  }

  function openSurahHref(sid: number, q: Record<string, string>) {
    const qs = new URLSearchParams(q).toString();
    router.push(qs.length ? `/quran/${sid}?${qs}` : `/quran/${sid}`);
  }

  async function go() {
    if (mode === "continueReading") {
      await handleContinueReading();
      return;
    }

    if (mode === "fullQuran") {
      const fatihaVerses = chapters.find((c) => c.id === 1)?.versesCount ?? 7;
      await persistHubSelection({
        mode: "fullQuran",
        selectedRange: { surahId: 1, startAyah: 1, endAyah: fatihaVerses },
      });
      openSurahHref(1, { ayahStart: "1", mode: "fullQuran" });
      return;
    }

    if (mode === "juz") {
      const j = Math.min(30, Math.max(1, Math.trunc(Number(juzNum) || 1)));
      const st = getJuzFirstAyah(j);
      if (!st) {
        Alert.alert("Juz unavailable", "Please pick a valid juz between 1 and 30.");
        return;
      }
      const meta = chapters.find((c) => c.id === st.surah);
      const endAyah = meta?.versesCount ?? st.ayah;
      await persistHubSelection({
        mode: "juz",
        selectedRange: { surahId: st.surah, startAyah: st.ayah, endAyah },
      });
      openSurahHref(st.surah, { ayahStart: String(st.ayah), mode: "juz" });
      return;
    }

    const sid = safeSurahId();
    if (sid == null) {
      Alert.alert("Pick a surah", "Enter a chapter number between 1 and 114.");
      return;
    }

    const meta = chapters.find((c) => c.id === sid);

    if (mode === "singleAyah") {
      const ay = Math.max(1, Math.trunc(Number(startAyah) || 1));
      await persistHubSelection({
        mode: "singleAyah",
        selectedRange: { surahId: sid, startAyah: ay, endAyah: ay },
      });
      openSurahHref(sid, {
        ayahStart: String(ay),
        ayahEnd: String(ay),
        mode: "singleAyah",
      });
      return;
    }

    if (mode === "ayahRange") {
      const lo = Math.max(1, Math.trunc(Number(startAyah) || 1));
      const hi = Math.max(lo, Math.trunc(Number(endAyah) || lo));
      await persistHubSelection({
        mode: "ayahRange",
        selectedRange: { surahId: sid, startAyah: lo, endAyah: hi },
      });
      openSurahHref(sid, { ayahStart: String(lo), ayahEnd: String(hi), mode: "ayahRange" });
      return;
    }

    await persistHubSelection({
      mode: "fullSurah",
      selectedRange:
        meta != null ? { surahId: sid, startAyah: 1, endAyah: meta.versesCount } : null,
    });
    openSurahHref(sid, { mode: "fullSurah" });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 120, gap: 16 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="heading">Reading modes</Text>
        <Text variant="secondary">
          Choose intention first. Verses stay on your phone with Arabic, translations, bookmarks, and reflections.
        </Text>

        <QuranReadingModePicker selected={mode} onSelectMode={setMode} />

        {mode !== "continueReading" && mode !== "fullQuran" && mode !== "juz" ? (
          <View style={{ gap: 10 }}>
            <NoteInput label="Surah" value={surahPick} onChangeText={setSurahPick} keyboardType="number-pad" placeholder="e.g. 2" minHeight={52} />
            {(mode === "singleAyah" || mode === "ayahRange") ? (
              <NoteInput label={mode === "singleAyah" ? "Ayah" : "From ayah"} value={startAyah} onChangeText={setStartAyah} keyboardType="number-pad" placeholder="1" minHeight={52} />
            ) : null}
            {mode === "ayahRange" ? (
              <NoteInput label="Through ayah" value={endAyah} onChangeText={setEndAyah} keyboardType="number-pad" placeholder={startAyah} minHeight={52} />
            ) : null}
          </View>
        ) : null}

        {mode === "juz" ? (
          <NoteInput label="Juz (1 – 30)" value={juzNum} onChangeText={setJuzNum} keyboardType="number-pad" placeholder="15" minHeight={52} />
        ) : null}

        <View style={{ gap: 8 }}>
          <Text variant="secondary">{LABELS[mode]}</Text>
          {surahChoices.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {surahChoices.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => setSurahPick(String(s.id))}
                  style={{ marginRight: 8, minHeight: 44, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1, borderColor: surahPick === String(s.id) ? c.fill : c.line, justifyContent: "center", backgroundColor: surahPick === String(s.id) ? c.mint : "transparent" }}
                >
                  <Text variant="small" tone="emerald">{s.id}</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <Text variant="small">Chapter index appears after the catalogue loads once.</Text>
          )}
        </View>

        <Button label={mode === "continueReading" ? "Return to paused ayah" : "Open reader"} onPress={() => void go()} />
        <Button kind="quiet" label="Surah catalogue" onPress={() => router.push("/(tabs)/quran")} />
      </ScrollView>
    </SafeAreaView>
  );
}

export default function QuranReadingHubRoute() {
  return (
    <ScreenErrorBoundary scope="quran-reading-hub">
      <QuranReadingHubInner />
    </ScreenErrorBoundary>
  );
}
