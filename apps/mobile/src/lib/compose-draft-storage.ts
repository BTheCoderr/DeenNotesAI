import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "./owner-scope";

const BASE = "deennotes.mobile.compose-draft.v1";

export async function readComposeDraft(owner: string | null, mode: string): Promise<string> {
  try {
    return (await AsyncStorage.getItem(scopedStorageKey(`${BASE}.${mode}`, owner))) ?? "";
  } catch {
    return "";
  }
}

export async function writeComposeDraft(owner: string | null, mode: string, text: string): Promise<void> {
  const key = scopedStorageKey(`${BASE}.${mode}`, owner);
  if (!text.trim()) {
    await AsyncStorage.removeItem(key);
    return;
  }
  await AsyncStorage.setItem(key, text);
}
