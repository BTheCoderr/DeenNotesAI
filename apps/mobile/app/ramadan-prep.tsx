import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { emptyPreparation, PREPARATION_AREAS, PREPARATION_COPY, READING_MINUTES, READING_WINDOWS, togglePreparationArea, type PreparationArea, type RamadanPreparation } from "@shared/ramadan-preparation";
import { clearRamadanPreparation, readRamadanPreparation, writeRamadanPreparation } from "../src/lib/ramadan-preparation-storage";
import { border, bronze, cardBg, emerald, fontSerifHeading, fontSizes, ink, muted, radii, spacing, stone } from "../src/theme";

const WINDOW_LABELS = { morning: "Morning", evening: "Evening", flexible: "Flexible" } as const;

export default function RamadanPreparationScreen() {
  const router = useRouter();
  const [plan, setPlan] = useState<RamadanPreparation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(false);
  const load = useCallback(async () => {
    setError(false);
    try {
      const saved = await readRamadanPreparation();
      if (mounted.current) setPlan(saved);
    } catch { if (mounted.current) setError(true); }
  }, []);
  useEffect(() => {
    mounted.current = true;
    void load();
    return () => { mounted.current = false; };
  }, [load]);
  async function save(next: RamadanPreparation, reset = false) {
    if (lock.current || !plan) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      if (reset) await clearRamadanPreparation();
      else await writeRamadanPreparation(next);
      if (mounted.current) setPlan(next);
    } catch { if (mounted.current) setError(true); }
    finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  function openArea(area: PreparationArea) {
    if (area === "quran") router.push("/(tabs)/quran");
    if (area === "salah") router.push("/salah-planner");
    if (area === "reflection") router.push("/(tabs)/reflect");
  }
  function resetPlan() {
    Alert.alert("Clear your plan?", "This removes only the preparation preferences saved on this phone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: () => void save(emptyPreparation(), true) },
    ]);
  }
  if (!plan) {
    return <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}><View style={styles.scroll}>
      {error ? <><Text style={styles.body}>Your plan could not be loaded.</Text><Pressable style={styles.primary} onPress={() => void load()} accessibilityRole="button"><Text style={styles.primaryText}>Try again</Text></Pressable></> : <ActivityIndicator color={emerald} accessibilityLabel="Loading preparation plan" />}
    </View></SafeAreaView>;
  }
  return (
    <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <Ionicons name="moon-outline" size={24} color={bronze} />
          <Text style={styles.title}>Prepare at your own pace</Text>
          <Text style={styles.body}>Choose what you want to make room for before Ramadan. Your plan stays on this device, and you can change it anytime.</Text>
        </View>
        <Text style={styles.section}>What would you like to focus on?</Text>
        {PREPARATION_AREAS.map((area) => {
          const selected = plan.areas.includes(area);
          const copy = PREPARATION_COPY[area];
          return (
            <View key={area} style={styles.card}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected, disabled: busy }} disabled={busy} onPress={() => void save(togglePreparationArea(plan, area))} style={styles.area}>
                <View style={[styles.check, selected && styles.checked]}>
                  {selected ? <Ionicons name="checkmark" size={18} color="#fff" /> : null}
                </View>
                <View style={styles.grow}><Text style={styles.label}>{copy.title}</Text><Text style={styles.body}>{copy.description}</Text></View>
              </Pressable>
              {selected ? <Pressable accessibilityRole="button" style={styles.link} onPress={() => openArea(area)}><Text style={styles.linkText}>{copy.action}</Text><Ionicons name="chevron-forward" size={18} color={emerald} /></Pressable> : null}
            </View>
          );
        })}
        {plan.areas.includes("quran") ? (
          <View style={styles.card}>
            <Text style={styles.section}>Your reading window</Text>
            <Text style={styles.body}>An intention, not a timer or a requirement.</Text>
            <View style={styles.chips}>{READING_MINUTES.map((minutes) => (
              <Pressable key={minutes} accessibilityRole="button" accessibilityState={{ selected: plan.readingMinutes === minutes, disabled: busy }} disabled={busy}
                onPress={() => void save({ ...plan, readingMinutes: plan.readingMinutes === minutes ? null : minutes })}
                style={[styles.chip, plan.readingMinutes === minutes && styles.active]}>
                <Text style={styles.chipText}>{minutes} min</Text>
              </Pressable>
            ))}</View>
            <View style={styles.chips}>{READING_WINDOWS.map((window) => (
              <Pressable key={window} accessibilityRole="button" accessibilityState={{ selected: plan.readingWindow === window, disabled: busy }} disabled={busy}
                onPress={() => void save({ ...plan, readingWindow: plan.readingWindow === window ? null : window })}
                style={[styles.chip, plan.readingWindow === window && styles.active]}>
                <Text style={styles.chipText}>{WINDOW_LABELS[window]}</Text>
              </Pressable>
            ))}</View>
          </View>
        ) : null}
        <View style={styles.card}>
          <Text style={styles.section}>Reminders on your terms</Text>
          <Text style={styles.body}>Review prayer reminder settings if you want them. This plan never schedules extra notifications.</Text>
          <Pressable style={styles.link} accessibilityRole="button" onPress={() => router.push("/settings/prayer")}><Text style={styles.linkText}>Review reminders</Text><Ionicons name="chevron-forward" size={18} color={emerald} /></Pressable>
        </View>
        {error ? <Text accessibilityRole="alert" style={styles.body}>Could not save changes. Your previous plan is kept. Try again.</Text> : null}
        <Pressable accessibilityRole="button" disabled={busy} style={styles.link} onPress={resetPlan}><Text style={styles.linkText}>Clear saved plan</Text></Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: stone },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: 48 },
  hero: { gap: spacing.sm, padding: spacing.lg, backgroundColor: "rgba(18,122,99,0.08)", borderRadius: radii.lg, borderWidth: 1, borderColor: "rgba(18,122,99,0.16)" },
  title: { fontFamily: fontSerifHeading, fontSize: fontSizes.xxl, color: ink, fontWeight: "600" },
  section: { fontSize: fontSizes.lg, fontFamily: fontSerifHeading, color: ink },
  body: { fontSize: fontSizes.sm, lineHeight: 21, color: muted },
  card: { backgroundColor: cardBg, borderRadius: radii.lg, borderWidth: 1, borderColor: border, padding: spacing.md, gap: spacing.sm },
  area: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 48 },
  check: { width: 26, height: 26, borderWidth: 1, borderColor: emerald, borderRadius: radii.sm, alignItems: "center", justifyContent: "center" },
  checked: { backgroundColor: emerald },
  grow: { flex: 1, gap: 4 },
  label: { fontSize: fontSizes.md, color: ink, fontWeight: "700" },
  link: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  linkText: { fontSize: fontSizes.sm, color: emerald, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { minHeight: 44, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: border, borderRadius: radii.pill, justifyContent: "center" },
  active: { backgroundColor: "rgba(18,122,99,0.1)", borderColor: emerald },
  chipText: { color: ink, fontSize: fontSizes.sm, fontWeight: "600" },
  primary: { minHeight: 48, backgroundColor: emerald, borderRadius: radii.md, paddingHorizontal: spacing.md, justifyContent: "center", alignSelf: "flex-start" },
  primaryText: { color: "#fff", fontWeight: "700" },
});
