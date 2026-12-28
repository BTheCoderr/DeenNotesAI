import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "../owner-scope";

export type RamadanCompanionState = {
  version: 1;
  intentions: string[];
  checklist: Record<string, boolean>;
  quranGoalAyahs: number | null;
  charityNote: string;
  charityGoal: string;
  duas: string[];
  fastingJournal: string;
  taraweehNotes: string;
  shawwalPlan: string;
  carryForwardGoal: string;
};

export const EMPTY_RAMADAN_COMPANION: RamadanCompanionState = {
  version: 1,
  intentions: [],
  checklist: {},
  quranGoalAyahs: null,
  charityNote: "",
  charityGoal: "",
  duas: [],
  fastingJournal: "",
  taraweehNotes: "",
  shawwalPlan: "",
  carryForwardGoal: "",
};

const BASE = "deennotes.mobile.ramadan-companion.v1";

export function normalizeRamadanCompanion(input: unknown): RamadanCompanionState {
  if (!input || typeof input !== "object") return { ...EMPTY_RAMADAN_COMPANION, intentions: [], checklist: {}, duas: [] };
  const row = input as Record<string, unknown>;
  if (row.version !== 1) return normalizeRamadanCompanion(null);
  const strings = (value: unknown) =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim()).slice(0, 20) : [];
  const checklist: Record<string, boolean> = {};
  if (row.checklist && typeof row.checklist === "object") {
    for (const [key, value] of Object.entries(row.checklist as Record<string, unknown>)) {
      if (typeof value === "boolean") checklist[key] = value;
    }
  }
  const goal = typeof row.quranGoalAyahs === "number" && row.quranGoalAyahs > 0 ? Math.trunc(row.quranGoalAyahs) : null;
  return {
    version: 1,
    intentions: strings(row.intentions),
    checklist,
    quranGoalAyahs: goal,
    charityNote: typeof row.charityNote === "string" ? row.charityNote.slice(0, 280) : "",
    charityGoal: typeof row.charityGoal === "string" ? row.charityGoal.slice(0, 160) : "",
    duas: strings(row.duas),
    fastingJournal: typeof row.fastingJournal === "string" ? row.fastingJournal.slice(0, 2000) : "",
    taraweehNotes: typeof row.taraweehNotes === "string" ? row.taraweehNotes.slice(0, 2000) : "",
    shawwalPlan: typeof row.shawwalPlan === "string" ? row.shawwalPlan.slice(0, 500) : "",
    carryForwardGoal: typeof row.carryForwardGoal === "string" ? row.carryForwardGoal.slice(0, 280) : "",
  };
}

export async function readRamadanCompanion(owner: string | null): Promise<RamadanCompanionState> {
  try {
    const raw = await AsyncStorage.getItem(scopedStorageKey(BASE, owner));
    return raw ? normalizeRamadanCompanion(JSON.parse(raw)) : normalizeRamadanCompanion(null);
  } catch {
    return normalizeRamadanCompanion(null);
  }
}

export async function writeRamadanCompanion(owner: string | null, state: RamadanCompanionState): Promise<void> {
  await AsyncStorage.setItem(scopedStorageKey(BASE, owner), JSON.stringify(normalizeRamadanCompanion(state)));
}
