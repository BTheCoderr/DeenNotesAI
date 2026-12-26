import AsyncStorage from "@react-native-async-storage/async-storage";
import { emptyPreparation, normalizePreparation, type RamadanPreparation } from "@shared/ramadan-preparation";
const KEY = "deennotes.mobile.ramadan-preparation.v1";
export async function readRamadanPreparation(): Promise<RamadanPreparation> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return emptyPreparation();
  try { return normalizePreparation(JSON.parse(raw)); }
  catch { return emptyPreparation(); }
}
export async function writeRamadanPreparation(plan: RamadanPreparation): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(normalizePreparation(plan)));
}
export async function clearRamadanPreparation(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
