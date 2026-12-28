import { useQuery } from "@tanstack/react-query";
import { isLoaded } from "expo-font";
import { ActivityIndicator, Alert, Pressable, Share, StyleSheet, Text, View } from "react-native";
import { apiUrl } from "../../lib/apiBase";
import { shareableAyah } from "@shared/ayah-share";
import { Link } from "expo-router";

import { useDailyAyahGlance } from "../../hooks/useDailyAyahGlance";
import { DEFAULT_TRANSLATION_ID, readMobileQuranPrefs } from "../../lib/mobile-quran-prefs";
import {
  fontSerifHeading,
  fontSizes,
  radii,
  spacing,
} from "../../theme";

export function DailyAyahCard() {
  const q = useDailyAyahGlance();

  const chapter = q.data?.ref.surahId, ayah = q.data?.ref.ayah;
  const live = useQuery({
    queryKey: ["shareable-ayah", chapter, ayah],
    enabled: !!chapter && !!ayah,
    staleTime: 1800000,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!chapter || !ayah) return null;
      const prefs = await readMobileQuranPrefs();
      const translationId = prefs.translationId ?? DEFAULT_TRANSLATION_ID;
      const response = await fetch(apiUrl("/api/quran/verse/" + encodeURIComponent(chapter + ":" + ayah) + "?translations=" + translationId), { signal });
      if (!response.ok) throw new Error("Verse unavailable");
      return shareableAyah(chapter, ayah, await response.json());
    },
  });
  const card = live.isError ? null : live.data;
  const arabicFont = isLoaded("AmiriQuran") ? "AmiriQuran" : undefined;
  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>Today’s ayah</Text>
      {card ? <>
        <View style={styles.verse}>
          <Text style={styles.meta}>Quran {card.key}</Text>
          <Text selectable accessibilityLanguage="ar" style={[styles.ar, { fontFamily: arabicFont }]}>{card.arabic}</Text>
          <Text selectable style={styles.h2}>{card.translation}</Text>
          <Text style={styles.bodyMuted}>{card.source}</Text>
        </View>
        <Pressable accessibilityRole="button" style={styles.share}
          onPress={() => void Share.share({ message: card.message }).catch(() => Alert.alert("Couldn’t open sharing. Please try again."))}>
          <Text style={styles.shareText}>Share verse as text</Text>
        </Pressable>
      </> : q.isPending || (live.isFetching && !live.data) ? <ActivityIndicator color="#F4E9D0"/> : <>
        {chapter && ayah ? <Text style={styles.meta}>Quran {chapter}:{ayah}</Text> : null}
        {q.data?.arabic ? <Text accessibilityLanguage="ar" style={[styles.ar, { fontFamily: arabicFont }]}>{q.data.arabic}</Text> : null}
        <Text style={styles.bodyMuted}>Sharing needs a matching verse and attributed translation.</Text>
        <Pressable accessibilityRole="button" style={{ paddingVertical: 12 }} onPress={() => chapter ? void live.refetch() : void q.refetch()}>
          <Text style={styles.btnTxt}>Check again</Text>
        </Pressable>
      </>}
      <Link href={chapter && ayah ? `/quran/${chapter}?ayahStart=${ayah}&mode=continueReading` : "/quran"} asChild>
        <Pressable style={styles.btn} accessibilityRole="button">
          <Text style={styles.btnTxt}>{q.data ? "Open in reader" : "Browse surahs"}</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: "#123E32", borderRadius: radii.lg, padding: spacing.xl, gap: spacing.md },
  kicker: { fontSize: fontSizes.xs, fontWeight: "700", color: "#E8C98A", textTransform: "uppercase", letterSpacing: 2 },
  verse: { gap: spacing.md, paddingVertical: spacing.sm },
  h2: { fontFamily: fontSerifHeading, fontSize: fontSizes.lg, lineHeight: 28, color: "#FFF9ED" },
  meta: { fontSize: fontSizes.sm, fontWeight: "600", color: "#E8C98A" },
  ar: { fontSize: 30, color: "#FFF9ED", textAlign: "right", writingDirection: "rtl", lineHeight: 58 },
  bodyMuted: { fontSize: fontSizes.sm, color: "#D3E3DA", lineHeight: 22 },
  share: { backgroundColor: "#FFF9ED", padding: 15, borderRadius: radii.md, minHeight: 48, justifyContent: "center" },
  shareText: { color: "#123E32", fontWeight: "700", textAlign: "center", fontSize: fontSizes.md },
  btn: { alignSelf: "stretch", borderWidth: 1, borderColor: "#789B8B", paddingHorizontal: spacing.lg, paddingVertical: 14, borderRadius: radii.md, minHeight: 48, justifyContent: "center" },
  btnTxt: { color: "#FFF9ED", fontWeight: "700", fontSize: fontSizes.md, textAlign: "center" },
});
