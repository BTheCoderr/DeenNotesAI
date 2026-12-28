import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "./owner-scope";
import { supabase } from "./supabase";
import { notifyWidgetChange } from "./widget-change";

export type PreferredReadingSlice = "daily" | "taraweeh";

export type ContinueReadingState = {
  surahId: number;
  ayah: number;
  updatedAt: number;
  /** Ramadan immersion prep: reading context only (no challenge UI yet). */
  preferredReadingSlice?: PreferredReadingSlice;
};

const BASE = "deennotes.mobile.quran.continue.v1";

async function currentOwner(): Promise<string | null> {
  const result = await supabase?.auth.getSession();
  return result?.data.session?.user.id ?? null;
}

function parseContinueReading(raw: string | null): ContinueReadingState | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<ContinueReadingState>;
    const surahId = Number(o.surahId);
    const ayah = Number(o.ayah);
    if (!Number.isFinite(surahId) || surahId < 1) return null;
    if (!Number.isFinite(ayah) || ayah < 1) return null;
    const slice = o.preferredReadingSlice === "taraweeh" ? "taraweeh" : "daily";
    return {
      surahId: Math.trunc(surahId),
      ayah: Math.trunc(ayah),
      updatedAt: typeof o.updatedAt === "number" ? o.updatedAt : Date.now(),
      preferredReadingSlice: o.preferredReadingSlice !== undefined ? slice : undefined,
    };
  } catch {
    return null;
  }
}

async function continueKey(owner?: string | null): Promise<string> {
  const resolved = owner === undefined ? await currentOwner() : owner;
  return scopedStorageKey(BASE, resolved);
}

export async function readContinueReading(owner?: string | null): Promise<ContinueReadingState | null> {
  try {
    const key = await continueKey(owner);
    const scoped = parseContinueReading(await AsyncStorage.getItem(key));
    if (scoped) return scoped;
    const resolved = owner === undefined ? await currentOwner() : owner;
    if (resolved) return null;
    const legacy = parseContinueReading(await AsyncStorage.getItem(BASE));
    if (!legacy) return null;
    await AsyncStorage.setItem(key, JSON.stringify(legacy));
    await AsyncStorage.removeItem(BASE);
    return legacy;
  } catch {
    return null;
  }
}

export async function writeContinueReading(
  next: Omit<ContinueReadingState, "updatedAt"> & Partial<Pick<ContinueReadingState, "preferredReadingSlice">>,
  owner?: string | null,
) {
  const prev = await readContinueReading(owner);
  const payload: ContinueReadingState = {
    surahId: next.surahId,
    ayah: next.ayah,
    preferredReadingSlice: next.preferredReadingSlice ?? prev?.preferredReadingSlice,
    updatedAt: Date.now(),
  };
  await AsyncStorage.setItem(await continueKey(owner), JSON.stringify(payload));
  notifyWidgetChange();
}

export async function writePreferredReadingSlice(slice: PreferredReadingSlice) {
  const prev = await readContinueReading();
  if (!prev) return;
  await writeContinueReading({
    surahId: prev.surahId,
    ayah: prev.ayah,
    preferredReadingSlice: slice,
  });
}

export async function clearContinueReading(owner: string): Promise<void> {
  await AsyncStorage.removeItem(scopedStorageKey(BASE, owner));
}
