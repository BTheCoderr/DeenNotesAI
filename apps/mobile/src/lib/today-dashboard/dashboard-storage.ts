import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "../owner-scope";
import { arrangeForInterests, DEFAULT_TODAY_DASHBOARD, normalizeTodayDashboard, type TodayDashboardPrefs } from "./dashboard";

const BASE = "deennotes.mobile.today-dashboard.v1";

export async function readTodayDashboard(owner: string | null): Promise<TodayDashboardPrefs> {
  try {
    const raw = await AsyncStorage.getItem(scopedStorageKey(BASE, owner));
    return raw ? normalizeTodayDashboard(JSON.parse(raw)) : normalizeTodayDashboard(DEFAULT_TODAY_DASHBOARD);
  } catch {
    return normalizeTodayDashboard(DEFAULT_TODAY_DASHBOARD);
  }
}

export async function writeTodayDashboard(owner: string | null, prefs: TodayDashboardPrefs): Promise<void> {
  await AsyncStorage.setItem(scopedStorageKey(BASE, owner), JSON.stringify(normalizeTodayDashboard(prefs)));
}

/** Uses the choices from setup for a first layout. One that was already arranged is never touched. */
export async function startTodayDashboard(owner: string | null, interests: readonly string[]): Promise<void> {
  if (!interests.length || (await AsyncStorage.getItem(scopedStorageKey(BASE, owner)))) return;
  await writeTodayDashboard(owner, arrangeForInterests(normalizeTodayDashboard(null), interests));
}
