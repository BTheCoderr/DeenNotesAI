import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { minutesUntil } from "@shared/today-rhythm";
import type { PrayerTodayPayload } from "../../api/types";
import { border, cardBg, emerald, fontSerifHeading, fontSizes, ink, muted, radii, spacing } from "../../theme";

type Props = { data: PrayerTodayPayload | null; now: number; loading: boolean; refreshing: boolean; onRetry: () => void };
function wallTime(epoch: number, timezone?: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", ...(timezone ? { timeZone: timezone } : {}) }).format(new Date(epoch));
  } catch { return ""; }
}

export function CompactPrayerSummary({ data, now, loading, refreshing, onRetry }: Props) {
  const router = useRouter();
  const epoch = data?.schedule.nextAtEpochMs;
  const mins = minutesUntil(epoch, now);
  const time = typeof epoch === "number" && mins !== null ? wallTime(epoch, data?.timezone) : "";
  const headline = mins !== null && data ? `${data.schedule.nextPrayer} in ${mins >= 60 ? `${Math.floor(mins/60)}h ${mins%60}m` : `${mins} min`}` : loading ? "Loading prayer times…" : "Prayer times need a refresh";
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.icon}><Ionicons name="time-outline" size={25} color="#fff"/></View>
        <View style={styles.info}>
          <Text style={styles.caption}>Next prayer</Text>
          <Text style={styles.headline}>{headline}</Text>
          {mins !== null && data ? <Text style={styles.caption}>{[time, data.locationLabel].filter(Boolean).join(" · ")}</Text> : <Text style={styles.caption}>{loading ? "Getting your selected location’s times." : "Check your connection or prayer settings."}</Text>}
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable style={styles.action} accessibilityRole="button" onPress={() => router.push("/(tabs)/prayer")}><Text style={styles.link}>Prayer schedule</Text><Ionicons name="chevron-forward" size={16} color={emerald}/></Pressable>
        {mins === null && !loading ? <Pressable style={styles.action} disabled={refreshing} accessibilityRole="button" onPress={onRetry}><Text style={styles.link}>{refreshing ? "Refreshing…" : "Retry"}</Text></Pressable> : <Pressable style={styles.action} accessibilityRole="button" onPress={() => router.push("/settings/prayer")}><Text style={styles.link}>Reminders</Text></Pressable>}
      </View>
    </View>
  );
}
const styles=StyleSheet.create({
  card:{backgroundColor:cardBg,borderWidth:1,borderColor:border,borderRadius:radii.lg,padding:spacing.md,gap:spacing.sm},
  row:{flexDirection:"row",alignItems:"center",gap:spacing.md},
  icon:{width:48,height:48,borderRadius:24,backgroundColor:emerald,alignItems:"center",justifyContent:"center"},
  info:{flex:1,gap:4},
  headline:{fontFamily:fontSerifHeading,fontSize:fontSizes.lg,color:ink},
  caption:{fontSize:fontSizes.sm,color:muted,lineHeight:20},
  actions:{flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:border},
  action:{minHeight:44,flexDirection:"row",alignItems:"center",gap:spacing.xs},
  link:{fontSize:fontSizes.sm,fontWeight:"700",color:emerald},
});
