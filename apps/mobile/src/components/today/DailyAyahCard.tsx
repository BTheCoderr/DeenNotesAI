import { useQuery } from "@tanstack/react-query";
import { Share, Alert } from "react-native";
import { apiUrl } from "../../lib/apiBase";
import { shareableAyah } from "@shared/ayah-share";
import { Link } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { useDailyAyahGlance } from "../../hooks/useDailyAyahGlance";
import {
  border,
  bronze,
  cardBg,
  emerald,
  fontSerifHeading,
  fontSizes,
  ink,
  muted,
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
      const response = await fetch(apiUrl("/api/quran/verse/" + encodeURIComponent(chapter + ":" + ayah) + "?translations=20"), { signal });
      if (!response.ok) throw new Error("Verse unavailable");
      return shareableAyah(chapter, ayah, await response.json());
    },
  });
  const card = live.isError ? null : live.data;
  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>Today’s ayah</Text>
      {card ? <>
        <View style={{ padding: 16, borderColor: bronze, borderRadius: 14, borderWidth: 1, gap: 12 }}>
          <Text style={styles.meta}>Quran {card.key}</Text>
          <Text selectable accessibilityLanguage="ar" style={[styles.ar, { fontSize: 26, lineHeight: 48 }]}>{card.arabic}</Text>
          <Text selectable style={styles.h2}>{card.translation}</Text>
          <Text style={styles.bodyMuted}>{card.source}</Text>
        </View>
        <Pressable accessibilityRole="button" style={{ backgroundColor: emerald, padding: 15, borderRadius: 14 }}
          onPress={() => void Share.share({ message: card.message }).catch(() => Alert.alert("Couldn’t open sharing. Please try again."))}>
          <Text style={{ color: "white", fontWeight: "600", textAlign: "center" }}>Share verse as text</Text>
        </Pressable>
      </> : q.isPending || (live.isFetching && !live.data) ? <ActivityIndicator color={emerald}/> : <>
        {chapter && ayah ? <Text style={styles.meta}>Quran {chapter}:{ayah}</Text> : null}
        {q.data?.arabic ? <Text accessibilityLanguage="ar" style={styles.ar}>{q.data.arabic}</Text> : null}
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
  card: {
    backgroundColor: cardBg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  center: { paddingVertical: spacing.md, alignItems: "flex-start" },
  kicker: {
    fontSize: fontSizes.xs,
    fontWeight: "800",
    color: bronze,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  h2: {
    fontFamily: fontSerifHeading,
    fontSize: fontSizes.lg,
    color: ink,
  },
  meta: { fontSize: fontSizes.sm, fontWeight: "700", color: bronze },
  ar: {
    fontSize: fontSizes.md,
    color: ink,
    textAlign: "right",
    writingDirection: "rtl",
    lineHeight: 38,
  },
  body: { fontSize: fontSizes.sm, color: ink, lineHeight: 22 },
  bodyMuted: { fontSize: fontSizes.sm, color: muted, lineHeight: 22 },
  btn: {
    marginTop: spacing.sm,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: emerald,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderRadius: radii.pill,
    minHeight: 48,
    justifyContent: "center",
  },
  btnTxt: { color: emerald, fontWeight: "700", fontSize: fontSizes.md },
});
