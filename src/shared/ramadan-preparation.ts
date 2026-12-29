/** User-authored preparation plan. No worship scoring, analytics or inferred habits. */
export const READING_MINUTES = [5, 10, 15, 20] as const;
export const READING_WINDOWS = ["morning", "evening", "flexible"] as const;
export const PREPARATION_AREAS = ["quran", "salah", "reflection"] as const;
export type ReadingMinutes = (typeof READING_MINUTES)[number];
export type ReadingWindow = (typeof READING_WINDOWS)[number];
export type PreparationArea = (typeof PREPARATION_AREAS)[number];
export type RamadanPreparation = {
  version: 1;
  readingMinutes: ReadingMinutes | null;
  readingWindow: ReadingWindow | null;
  areas: PreparationArea[];
};
export function emptyPreparation(): RamadanPreparation {
  return { version: 1, readingMinutes: null, readingWindow: null, areas: [] };
}
export function normalizePreparation(input: unknown): RamadanPreparation {
  if (!input || typeof input !== "object") return emptyPreparation();
  const row = input as Record<string, unknown>;
  if (row.version !== 1) return emptyPreparation();
  const source = Array.isArray(row.areas) ? row.areas : [];
  return {
    version: 1,
    readingMinutes: READING_MINUTES.find((v) => v === row.readingMinutes) ?? null,
    readingWindow: READING_WINDOWS.find((v) => v === row.readingWindow) ?? null,
    areas: PREPARATION_AREAS.filter((v) => source.includes(v)),
  };
}
export function togglePreparationArea(plan: RamadanPreparation, area: PreparationArea): RamadanPreparation {
  const areas = plan.areas.includes(area) ? plan.areas.filter((v) => v !== area) : [...plan.areas, area];
  return normalizePreparation({ ...plan, areas });
}
export const PREPARATION_COPY: Record<PreparationArea, { title: string; description: string; action: string }> = {
  quran: { title: "Quran reading", description: "Set aside a realistic reading or listening window.", action: "Open Quran" },
  salah: { title: "Salah planning", description: "Organize responsibilities around your prayer windows.", action: "Open Salah planner" },
  reflection: { title: "Personal reflection", description: "Save intentions and ideas you want to revisit.", action: "Open reflections" },
};
