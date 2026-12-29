import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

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
