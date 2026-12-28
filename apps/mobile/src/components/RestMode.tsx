import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useSyncExternalStore } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { emerald, ink, muted } from "../theme";

const key = "deennotes.mobile.rest.v1";
let state = { paused: false, ready: false, busy: false, error: false };
const listeners = new Set<() => void>();
function update(patch: Partial<typeof state>) {
  state = { ...state, ...patch };
  listeners.forEach(listener => listener());
}
let generation = 0;
export function resetRestMode() {
  generation++;
  update({ busy: false, paused: false, error: false, ready: true });
}
async function persist(next?: boolean) {
  if (state.busy) return;
  const current = generation;
  const apply = (patch: Partial<typeof state>) => { if (generation === current) update(patch); };
  update({ busy: true, error: false });
  try {
    if (next === undefined) {
      const value = await AsyncStorage.getItem(key);
      apply({ paused: value === "1", ready: true });
    } else {
      await AsyncStorage.setItem(key, next ? "1" : "0");
      apply({ paused: next, ready: true });
    }
  } catch { apply({ error: true }); }
  finally { apply({ busy: false }); }
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) void persist();
  return () => { listeners.delete(listener); };
}
export function useRestMode() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
export function setRestPaused(next: boolean) {
  void persist(next);
}
export function RestMode() {
  const { paused, ready, busy, error } = useRestMode();
  return <View style={{ padding: 16, backgroundColor: "#eff5ec", borderRadius: 18, flexDirection: "row", alignItems: "center", gap: 12 }}>
    <Ionicons name="leaf-outline" color={emerald} size={24}/>
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={{ fontWeight: "600", fontSize: 17, color: ink }}>Rest mode</Text>
      <Text style={{ fontSize: 14, lineHeight: 20, color: muted }}>{paused
        ? "Salah checkmarks are paused on this device. Prayer times and reminders stay the same."
        : "Pause Salah checkmarks on this device. Keep your progress."}</Text>
      {error && <Pressable accessibilityRole="button" style={{ paddingVertical: 12 }} onPress={() => void persist()}>
        <Text accessibilityRole="alert" style={{ color: emerald }}>Couldn’t access this setting. Reload</Text>
      </Pressable>}
    </View>
    <Switch accessibilityLabel="Rest mode" trackColor={{ true: emerald }} disabled={!ready || busy} value={paused} onValueChange={value => void persist(value)}/>
  </View>;
}
