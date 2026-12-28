import AsyncStorage from "@react-native-async-storage/async-storage";
import { emptyPreparation, normalizePreparation, type RamadanPreparation } from "@shared/ramadan-preparation";

import { scopedStorageKey } from "./owner-scope";

const BASE = "deennotes.mobile.ramadan-preparation.v1";
const LEGACY = "deennotes.mobile.ramadan-preparation.v1";

async function migrateLegacy(owner: string | null): Promise<void> {
  if (owner) return;
  const scoped = scopedStorageKey(BASE, owner);
  if (scoped === LEGACY) return;
  const existing = await AsyncStorage.getItem(scoped);
  if (existing) return;
  const legacy = await AsyncStorage.getItem(LEGACY);
  if (legacy) await AsyncStorage.setItem(scoped, legacy);
}

export async function readRamadanPreparation(owner: string | null = null): Promise<RamadanPreparation> {
  await migrateLegacy(owner);
  const raw = await AsyncStorage.getItem(scopedStorageKey(BASE, owner));
  if (!raw) return emptyPreparation();
  try { return normalizePreparation(JSON.parse(raw)); }
  catch { return emptyPreparation(); }
}
export async function writeRamadanPreparation(plan: RamadanPreparation, owner: string | null = null): Promise<void> {
  await AsyncStorage.setItem(scopedStorageKey(BASE, owner), JSON.stringify(normalizePreparation(plan)));
}
export async function clearRamadanPreparation(owner: string | null = null): Promise<void> {
  await AsyncStorage.removeItem(scopedStorageKey(BASE, owner));
}
