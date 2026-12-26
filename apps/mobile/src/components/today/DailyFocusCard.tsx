import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { DAILY_FOCUS_COPY, DAILY_FOCUS_IDS, DEFAULT_DAILY_FOCUS, type DailyFocusPreference } from "@shared/daily-focus";

import { readDailyFocus, writeDailyFocus } from "../../lib/daily-focus-storage";
import { border, cardBg, emerald, fontSerifHeading, fontSizes, ink, muted, radii, spacing } from "../../theme";

export function DailyFocusCard() {
  const router = useRouter();
  const [pref, setPref] = useState<DailyFocusPreference>(DEFAULT_DAILY_FOCUS);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState(false);
  const locked = useRef(false);

  useEffect(() => {
    let mounted = true;
    void readDailyFocus().then((saved) => {
      if (!mounted) return;
      setPref(saved);
      setReady(true);
    });
    return () => { mounted = false; };
  }, []);

  async function save(next: DailyFocusPreference) {
    if (locked.current || !ready) return;
    locked.current = true;
    setBusy(true);
    setError(false);
    try {
      await writeDailyFocus(next);
      setPref(next);
      setEditing(false);
    } catch {
      setError(true);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  function openFocus() {
    if (pref.focus === "quran") router.push("/(tabs)/quran");
    if (pref.focus === "salah") router.push("/salah-planner");
    if (pref.focus === "reflection") router.push("/(tabs)/reflect");
  }

  if (!ready) return null;

  const copy = pref.focus ? DAILY_FOCUS_COPY[pref.focus] : null;
  const showChoices = editing || !pref.focus;
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{pref.preparingForRamadan ? "Prepare for Ramadan" : "Your daily focus"}</Text>
          <Text style={styles.body}>{copy ? (pref.preparingForRamadan ? copy.ramadan : copy.daily) : "Choose one small step, whenever you are ready."}</Text>
        </View>
        {copy && !editing ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Change daily focus" onPress={() => setEditing(true)} style={styles.change}>
            <Text style={styles.changeText}>Change</Text>
          </Pressable>
        ) : null}
      </View>
      {showChoices ? (
        <View style={styles.choices}>
          {DAILY_FOCUS_IDS.map((focus) => (
            <Pressable key={focus} accessibilityRole="button" accessibilityState={{ selected: pref.focus === focus, disabled: busy }}
              disabled={busy} onPress={() => void save({ ...pref, focus })}
              style={[styles.chip, pref.focus === focus && styles.chipSelected]}>
              <Text style={[styles.chipText, pref.focus === focus && styles.selectedText]}>{DAILY_FOCUS_COPY[focus].label}</Text>
            </Pressable>
          ))}
          {pref.focus ? (
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => void save({ ...pref, focus: null })} style={styles.change}>
              <Text style={styles.changeText}>Clear focus</Text>
            </Pressable>
          ) : null}
        </View>
      ) : copy ? (
        <Pressable accessibilityRole="button" onPress={openFocus} style={styles.primary}>
          <Text style={styles.primaryText}>{copy.action}</Text>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </Pressable>
      ) : null}
      <View style={styles.preference}>
        <View style={styles.titleBlock}>
          <Text style={styles.prefLabel}>Ramadan preparation</Text>
          <Text style={styles.small}>Optional, saved on this device.</Text>
        </View>
        <Switch accessibilityLabel="Ramadan preparation" value={pref.preparingForRamadan} disabled={busy}
          onValueChange={(preparingForRamadan) => void save({ ...pref, preparingForRamadan })} />
      </View>
      {pref.preparingForRamadan ? (
        <Pressable accessibilityRole="button" onPress={() => router.push("/ramadan-prep")} style={styles.prepLink}>
          <Text style={styles.changeText}>Open preparation plan</Text>
          <Ionicons name="chevron-forward" size={18} color={emerald} />
        </Pressable>
      ) : null}
      {error ? <Text accessibilityRole="alert" style={styles.body}>Could not save your preference. Please try again.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: cardBg, borderRadius: radii.lg, borderWidth: 1, borderColor: border, padding: spacing.lg, gap: spacing.md },
  heading: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  titleBlock: { flex: 1, gap: 3 },
  title: { fontSize: fontSizes.lg, fontFamily: fontSerifHeading, color: ink },
  body: { fontSize: fontSizes.sm, color: muted, lineHeight: 21 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { minHeight: 44, borderWidth: 1, borderColor: border, borderRadius: radii.pill, paddingHorizontal: spacing.md, justifyContent: "center" },
  chipSelected: { borderColor: emerald, backgroundColor: "rgba(18,122,99,0.08)" },
  chipText: { fontSize: fontSizes.sm, color: ink, fontWeight: "600" },
  selectedText: { color: emerald },
  change: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.xs },
  changeText: { fontSize: fontSizes.sm, fontWeight: "700", color: emerald },
  primary: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: emerald, borderRadius: radii.md, paddingHorizontal: spacing.md, minHeight: 48 },
  primaryText: { color: "#fff", fontSize: fontSizes.md, fontWeight: "700" },
  preference: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: border, paddingTop: spacing.md },
  prefLabel: { fontSize: fontSizes.sm, fontWeight: "700", color: ink },
  prepLink: { flexDirection: "row", minHeight: 44, alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  small: { fontSize: fontSizes.xs, color: muted },
});
