import { useRestMode } from "../RestMode";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { normalizeRhythm, visibleRhythm, toggleRhythm, type RhythmId, type RhythmState } from "@shared/today-rhythm";
import { readTodayRhythm, writeTodayRhythm } from "../../lib/today-rhythm-storage";
import type { ContinueReadingState } from "../../lib/quran-continue-reading";
import { border, cardBg, emerald, fontSerifHeading, fontSizes, ink, muted, radii, spacing } from "../../theme";

type Props = { day: string; reading: ContinueReadingState | null; plannerDone: number; plannerTotal: number };

export function TodayRhythmCard({ day, reading, plannerDone, plannerTotal }: Props) {
  const router = useRouter();
  const [saved, setSaved] = useState<RhythmState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const locked = useRef(false);
  const currentDay = useRef(day);
  const state = normalizeRhythm(saved, day);
  const rest = useRestMode();
  const { ids, complete } = visibleRhythm(state, rest.paused || !rest.ready);
  const ready = saved?.day === day;
  useEffect(() => {
    currentDay.current = day;
  }, [day]);
  useEffect(() => {
    let active = true;
    void readTodayRhythm(day).then((value) => { if (active) { setSaved(value); setError(false); } }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [day]);
  async function toggle(id: RhythmId) {
    if (locked.current || !ready) return;
    locked.current = true;
    setBusy(true);
    setError(false);
    const next = toggleRhythm(state, id, day);
    try {
      await writeTodayRhythm(next);
      if (currentDay.current === day) setSaved(next);
    } catch { if (currentDay.current === day) setError(true); }
    finally { locked.current = false; setBusy(false); }
  }
  function open(id: RhythmId) {
    if (id === "quran") router.push(reading ? `/quran/${reading.surahId}?ayahStart=${reading.ayah}&mode=continueReading` : "/(tabs)/quran");
    if (id === "reflection") router.push("/(tabs)/reflect");
    if (id === "salah") router.push("/salah-planner");
  }
  const copy = {
    quran: { title: reading ? "Continue Quran" : "Read Quran", sub: reading ? `Surah ${reading.surahId} · Ayah ${reading.ayah}` : "Choose a surah", icon: "book-outline" as const },
    reflection: { title: "Personal reflection", sub: "Write or revisit a note", icon: "create-outline" as const },
    salah: { title: "Salah planner", sub: plannerTotal > 0 ? `${plannerDone} of ${plannerTotal} planned tasks` : "Organize your day", icon: "calendar-outline" as const },
  };
  return (
    <View style={styles.section}>
      <Text style={styles.title}>Today’s rhythm</Text>
      <Text style={styles.subtitle}>{ids.length === 3 ? "Three" : "Two"} optional steps. No streak to keep.</Text>
      <View style={styles.list}>
        {ids.map((id, index) => {
          const item = copy[id], done = state.marked.includes(id);
          return (
            <View key={id} style={[styles.row, index > 0 && styles.separator]}>
              <Pressable style={styles.open} accessibilityRole="button" accessibilityLabel={item.title} onPress={() => open(id)}>
                <View style={styles.icon}><Ionicons name={item.icon} size={21} color={emerald}/></View>
                <View style={styles.info}><Text style={styles.label}>{item.title}</Text><Text style={styles.subtitle}>{item.sub}</Text></View>
                <Ionicons name="chevron-forward" size={17} color={muted}/>
              </Pressable>
              <Pressable accessibilityRole="checkbox" accessibilityLabel={`Mark ${item.title} for today`} accessibilityState={{ checked: done, disabled: !ready || busy }}
                disabled={!ready || busy} onPress={() => void toggle(id)} style={styles.checkTap}>
                <View style={[styles.circle, done && styles.checked]}>{done ? <Ionicons name="checkmark" size={18} color="#fff"/> : null}</View>
              </Pressable>
            </View>
          );
        })}
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.subtitle}>Could not update your local checklist. You can still use each feature.</Text> : null}
      {ready && rest.ready && complete ? <Text style={styles.end}>You’ve marked today’s steps. You can stop here.</Text> : null}
    </View>
  );
}
const styles=StyleSheet.create({
  section:{ gap: spacing.xs },
  title:{ fontFamily:fontSerifHeading, fontSize:fontSizes.xl,color:ink },
  subtitle:{fontSize:fontSizes.sm,color:muted,lineHeight:20},
  list:{marginTop:spacing.sm,borderWidth:1,borderColor:border,borderRadius:radii.lg,backgroundColor:cardBg,overflow:"hidden"},
  row:{flexDirection:"row",alignItems:"center",paddingHorizontal:spacing.sm},
  separator:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:border},
  open:{flex:1,flexDirection:"row",alignItems:"center",gap:spacing.sm,minHeight:76,paddingVertical:spacing.sm},
  icon:{width:40,height:40,alignItems:"center",justifyContent:"center",borderRadius:radii.md,backgroundColor:"rgba(18,122,99,0.08)"},
  info:{flex:1,gap:2},
  label:{fontSize:fontSizes.md,fontWeight:"700",color:ink},
  checkTap:{minHeight:48,minWidth:48,alignItems:"center",justifyContent:"center"},
  circle:{width:26,height:26,borderRadius:13,borderWidth:1,borderColor:emerald,alignItems:"center",justifyContent:"center"},
  checked:{backgroundColor:emerald},
  end:{color:emerald,fontSize:fontSizes.sm,lineHeight:20,marginTop:spacing.xs},
});
