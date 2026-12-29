import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "../owner-scope";
import type { PresentationMemory } from "./presentation-policy";

const BASE = "deennotes.mobile.subscription-presentation.v1";

const EMPTY: PresentationMemory = {
  meaningfulSessions: 0,
  lastUnsolicitedAt: null,
  dismissals: 0,
  cooldownUntil: null,
};

export async function readPresentationMemory(owner: string | null): Promise<PresentationMemory> {
  try {
    const raw = await AsyncStorage.getItem(scopedStorageKey(BASE, owner));
    if (!raw) return { ...EMPTY };
    const row = JSON.parse(raw) as Partial<PresentationMemory>;
    return {
      meaningfulSessions: typeof row.meaningfulSessions === "number" ? row.meaningfulSessions : 0,
      lastUnsolicitedAt: typeof row.lastUnsolicitedAt === "number" ? row.lastUnsolicitedAt : null,
      dismissals: typeof row.dismissals === "number" ? row.dismissals : 0,
      cooldownUntil: typeof row.cooldownUntil === "number" ? row.cooldownUntil : null,
    };
  } catch {
    return { ...EMPTY };
  }
}

export async function writePresentationMemory(owner: string | null, memory: PresentationMemory): Promise<void> {
  await AsyncStorage.setItem(scopedStorageKey(BASE, owner), JSON.stringify(memory));
}
