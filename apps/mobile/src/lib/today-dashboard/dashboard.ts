export const TODAY_SECTION_IDS = [
  "greeting",
  "prayer",
  "dailyAyah",
  "continueReading",
  "forToday",
  "unfinishedReflection",
  "quickNote",
  "recentReflections",
  "salahPlanner",
  "ramadan",
  "intentions",
  "weeklyRecap",
] as const;

export type TodaySectionId = (typeof TODAY_SECTION_IDS)[number];

export type TodayDashboardPrefs = {
  version: 1;
  order: TodaySectionId[];
  hidden: TodaySectionId[];
  focus: "quran" | "salah" | "reflection" | null;
};

/** The approved Today page is the greeting, the next prayer, the reader's place and three small things. The rest is optional. */
const DEFAULT_HIDDEN: TodaySectionId[] = [
  "dailyAyah",
  "unfinishedReflection",
  "quickNote",
  "recentReflections",
  "salahPlanner",
  "ramadan",
  "intentions",
  "weeklyRecap",
];

export const DEFAULT_TODAY_DASHBOARD: TodayDashboardPrefs = {
  version: 1,
  order: [...TODAY_SECTION_IDS],
  hidden: [...DEFAULT_HIDDEN],
  focus: null,
};

export const TODAY_SECTION_LABELS: Record<TodaySectionId, string> = {
  greeting: "Greeting and dates",
  prayer: "Next prayer",
  dailyAyah: "Daily ayah",
  continueReading: "Where you stopped",
  forToday: "For today",
  unfinishedReflection: "Unfinished reflection",
  quickNote: "Quick note",
  recentReflections: "Recent reflections",
  salahPlanner: "Salah planner",
  ramadan: "Ramadan",
  intentions: "Intentions",
  weeklyRecap: "Weekly recap",
};

function isSection(value: unknown): value is TodaySectionId {
  return typeof value === "string" && (TODAY_SECTION_IDS as readonly string[]).includes(value);
}

export function normalizeTodayDashboard(input: unknown): TodayDashboardPrefs {
  if (!input || typeof input !== "object") return { ...DEFAULT_TODAY_DASHBOARD, order: [...TODAY_SECTION_IDS], hidden: [...DEFAULT_HIDDEN] };
  const row = input as Record<string, unknown>;
  if (row.version !== 1) return normalizeTodayDashboard(null);
  const seen = new Set<TodaySectionId>();
  const order: TodaySectionId[] = [];
  if (Array.isArray(row.order)) {
    for (const item of row.order) {
      if (isSection(item) && !seen.has(item)) {
        seen.add(item);
        order.push(item);
      }
    }
  }
  for (const id of TODAY_SECTION_IDS) {
    if (!seen.has(id)) order.push(id);
  }
  const hidden = Array.isArray(row.hidden) ? row.hidden.filter(isSection) : [...DEFAULT_HIDDEN];
  const focus = row.focus === "quran" || row.focus === "salah" || row.focus === "reflection" ? row.focus : null;
  return { version: 1, order, hidden: [...new Set(hidden)], focus };
}

export function moveTodaySection(prefs: TodayDashboardPrefs, id: TodaySectionId, direction: -1 | 1): TodayDashboardPrefs {
  const order = [...prefs.order];
  const index = order.indexOf(id);
  const next = index + direction;
  if (index < 0 || next < 0 || next >= order.length) return prefs;
  const swap = order[next];
  order[next] = id;
  order[index] = swap;
  return { ...prefs, order };
}

export function setTodaySectionHidden(prefs: TodayDashboardPrefs, id: TodaySectionId, hidden: boolean): TodayDashboardPrefs {
  const next = new Set(prefs.hidden);
  if (hidden) next.add(id);
  else next.delete(id);
  return { ...prefs, hidden: [...next] };
}

export function visibleTodaySections(prefs: TodayDashboardPrefs): TodaySectionId[] {
  const hidden = new Set(prefs.hidden);
  const visible = prefs.order.filter((id) => !hidden.has(id));
  if (!prefs.focus) return visible;
  const focusSection: TodaySectionId =
    prefs.focus === "quran" ? "continueReading" : prefs.focus === "salah" ? "prayer" : "unfinishedReflection";
  return [focusSection, ...visible.filter((id) => id !== focusSection && id !== "greeting")].reduce<TodaySectionId[]>(
    (list, id) => (list.includes(id) ? list : [...list, id]),
    visible.includes("greeting") ? ["greeting"] : [],
  );
}
