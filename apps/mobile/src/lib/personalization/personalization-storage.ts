import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "../owner-scope";
import {
  DEFAULT_PERSONALIZATION,
  normalizePersonalization,
  rememberSetting,
  touchPreference,
  type PersonalizationState,
} from "./personalization";

const BASE = "deennotes.mobile.personalization.v1";

export async function readPersonalization(owner: string | null): Promise<PersonalizationState> {
  try {
    const raw = await AsyncStorage.getItem(scopedStorageKey(BASE, owner));
    return raw ? normalizePersonalization(JSON.parse(raw)) : { ...DEFAULT_PERSONALIZATION, preferenceTouches: {} };
  } catch {
    return { ...DEFAULT_PERSONALIZATION, preferenceTouches: {} };
  }
}

export async function writePersonalization(owner: string | null, state: PersonalizationState): Promise<void> {
  await AsyncStorage.setItem(scopedStorageKey(BASE, owner), JSON.stringify(normalizePersonalization(state)));
}

export async function recordSettingVisit(owner: string | null, id: string): Promise<void> {
  const current = await readPersonalization(owner);
  await writePersonalization(owner, rememberSetting(current, id));
}

export async function recordPreferenceTouch(owner: string | null, key: string): Promise<void> {
  const current = await readPersonalization(owner);
  await writePersonalization(owner, touchPreference(current, key));
}

export async function resetPersonalization(owner: string | null): Promise<void> {
  await writePersonalization(owner, { ...DEFAULT_PERSONALIZATION, preferenceTouches: {} });
}
