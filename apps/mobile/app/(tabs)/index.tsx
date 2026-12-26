import { RestMode } from "../../src/components/RestMode";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { rhythmDayKey } from "@shared/today-rhythm";

import { usePrayerToday } from "../../src/api/hooks/usePrayerToday";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { CompactPrayerSummary } from "../../src/components/today/CompactPrayerSummary";
import { TodayRhythmCard } from "../../src/components/today/TodayRhythmCard";
import { DailyFocusCard } from "../../src/components/today/DailyFocusCard";
import { DailyAyahCard } from "../../src/components/today/DailyAyahCard";
import { JourneyWeekStrip } from "../../src/components/today/JourneyWeekStrip";
import { SettingsGearButton } from "../../src/components/settings/SettingsGearButton";
import { SETTINGS_PROFILE_ROUTE } from "../../src/contracts/nav";
import { DEENNOTES_SAFETY_DISCLAIMER } from "../../src/contracts/safety-copy";
import { readSalahPlannerCompletionSummary } from "../../src/lib/salah-planner-storage";
import { readContinueReading, type ContinueReadingState } from "../../src/lib/quran-continue-reading";
import { border, cardBg, emerald, fontSerifHeading, fontSizes, ink, muted, radii, spacing, stone } from "../../src/theme";

const ONBOARDING_DONE_KEY = "deennotes.mobile.onboarding.v1";

export default function TodayScreen() {
  return <ScreenErrorBoundary scope="today"><TodayScreenInner /></ScreenErrorBoundary>;
}
function TodayScreenInner() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data, isLoading, isError, refetch, isRefetching, isFetching } = usePrayerToday();
  const [now, setNow] = useState(Date.now);
  const [reading, setReading] = useState<ContinueReadingState | null>(null);
  const [planner, setPlanner] = useState({ done: 0, total: 0 });
  const [revision, setRevision] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const refreshedEpoch = useRef<number | null>(null);
  const day = rhythmDayKey(new Date(now));

  useFocusEffect(useCallback(() => {
    let active = true;
    setNow(Date.now());
    setRevision((v) => v + 1);
    void readContinueReading().then((value) => { if (active) setReading(value); }).catch(() => {});
    void readSalahPlannerCompletionSummary().then((value) => { if (active) setPlanner(value); }).catch(() => {});
    void refetch();
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => { active = false; clearInterval(timer); };
  }, [refetch]));
  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(ONBOARDING_DONE_KEY).then((v) => {
      if (alive && v !== "1") router.replace("/onboarding");
    }).catch(() => {});
    return () => { alive = false; };
  }, [router]);

  const prayer = !isError && data?.ok ? data : null;
  const epoch = prayer?.schedule.nextAtEpochMs ?? null;
  useEffect(() => {
    if (epoch !== null && Number.isFinite(epoch) && epoch <= now && !isFetching && refreshedEpoch.current !== epoch) {
      refreshedEpoch.current = epoch;
      void refetch();
    }
  }, [epoch, now, isFetching, refetch]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 24) + spacing.lg }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { setNow(Date.now()); void refetch(); }} tintColor={emerald}/>}>
        <View style={styles.header}>
          <View style={styles.heading}>
            <Text style={styles.greeting}>As-salamu alaykum</Text>
            <Text style={styles.date}>{new Date(now).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</Text>
          </View>
          <SettingsGearButton href={SETTINGS_PROFILE_ROUTE}/>
        </View>
        <CompactPrayerSummary data={prayer} now={now} loading={isLoading} refreshing={isRefetching} onRetry={() => void refetch()}/>
        <RestMode/>
        <TodayRhythmCard day={day} reading={reading} plannerDone={planner.done} plannerTotal={planner.total}/>
        <Pressable style={styles.prep} accessibilityRole="button" onPress={() => router.push("/ramadan-prep")}>
          <View style={styles.prepIcon}><Ionicons name="moon-outline" size={22} color={emerald}/></View>
          <View style={styles.heading}><Text style={styles.prepTitle}>Ramadan preparation</Text><Text style={styles.date}>Make a plan at your own pace.</Text></View>
          <Ionicons name="chevron-forward" size={18} color={muted}/>
        </Pressable>
        <DailyAyahCard/>
        <Pressable style={styles.more} accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded((v) => !v)}>
          <Text style={styles.moreLabel}>More for today</Text>
          <Ionicons name={expanded ? "chevron-up" : "chevron-down"} color={muted} size={20}/>
        </Pressable>
        {expanded ? <View style={styles.extra}>
          <DailyFocusCard/>
          <JourneyWeekStrip revision={revision}/>
        </View> : null}
        <Text style={styles.disclaimer}>{DEENNOTES_SAFETY_DISCLAIMER}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:stone},
  scroll:{paddingHorizontal:spacing.lg,paddingTop:spacing.sm,gap:spacing.lg},
  header:{flexDirection:"row",alignItems:"center",gap:spacing.sm},
  heading:{flex:1,gap:4},
  greeting:{fontFamily:fontSerifHeading,fontSize:fontSizes.xxl,color:emerald},
  date:{fontSize:fontSizes.sm,color:muted,lineHeight:20},
  prep:{flexDirection:"row",alignItems:"center",gap:spacing.sm,minHeight:72,backgroundColor:cardBg,borderWidth:1,borderColor:border,borderRadius:radii.lg,padding:spacing.md},
  prepIcon:{width:40,height:40,borderRadius:radii.md,alignItems:"center",justifyContent:"center",backgroundColor:"rgba(18,122,99,0.08)"},
  prepTitle:{fontSize:fontSizes.md,fontWeight:"700",color:ink},
  more:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",minHeight:44},
  moreLabel:{fontSize:fontSizes.md,fontWeight:"700",color:emerald},
  extra:{gap:spacing.md},
  disclaimer:{fontSize:fontSizes.xs,color:muted,lineHeight:18,paddingBottom:spacing.sm},
});
