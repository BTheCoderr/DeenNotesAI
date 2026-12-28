import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "../owner-scope";
import { EMPTY_SESSION_MEMORY, normalizeSessionMemory, noteAppOpen, type SessionMemory } from "./sessions";

const BASE = "deennotes.mobile.sessions.v1";

export async function readSessionMemory(owner: string | null): Promise<SessionMemory> {
  try {
    const raw = await AsyncStorage.getItem(scopedStorageKey(BASE, owner));
    return raw ? normalizeSessionMemory(JSON.parse(raw)) : { ...EMPTY_SESSION_MEMORY };
  } catch {
    return { ...EMPTY_SESSION_MEMORY };
  }
}

export async function recordSessionOpen(owner: string | null, nowMs = Date.now()): Promise<SessionMemory> {
  const next = noteAppOpen(await readSessionMemory(owner), nowMs);
  await AsyncStorage.setItem(scopedStorageKey(BASE, owner), JSON.stringify(next));
  return next;
}
