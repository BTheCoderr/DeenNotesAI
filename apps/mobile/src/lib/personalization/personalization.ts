export type PersonalizationState = {
  version: 1;
  enabled: boolean;
  recentSettings: string[];
  preferenceTouches: Record<string, number>;
};

export const DEFAULT_PERSONALIZATION: PersonalizationState = {
  version: 1,
  enabled: true,
  recentSettings: [],
  preferenceTouches: {},
};

const ALLOWED_TOUCHES = new Set([
  "appearance",
  "reciter",
  "reading",
  "reminders",
  "offline",
  "journal",
  "today",
]);

export function normalizePersonalization(input: unknown): PersonalizationState {
  if (!input || typeof input !== "object") return { ...DEFAULT_PERSONALIZATION, preferenceTouches: {} };
  const row = input as Record<string, unknown>;
  if (row.version !== 1) return { ...DEFAULT_PERSONALIZATION, preferenceTouches: {} };
  const recent = Array.isArray(row.recentSettings)
    ? row.recentSettings.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length < 80).slice(0, 3)
    : [];
  const touches: Record<string, number> = {};
  if (row.preferenceTouches && typeof row.preferenceTouches === "object") {
    for (const [key, value] of Object.entries(row.preferenceTouches as Record<string, unknown>)) {
      if (!ALLOWED_TOUCHES.has(key)) continue;
      const n = typeof value === "number" ? Math.trunc(value) : NaN;
      if (Number.isFinite(n) && n > 0) touches[key] = Math.min(n, 999);
    }
  }
  return {
    version: 1,
    enabled: row.enabled !== false,
    recentSettings: recent,
    preferenceTouches: touches,
  };
}

export function rememberSetting(state: PersonalizationState, id: string): PersonalizationState {
  const next = [id, ...state.recentSettings.filter((item) => item !== id)].slice(0, 3);
  return { ...state, recentSettings: next };
}

export function touchPreference(state: PersonalizationState, key: string): PersonalizationState {
  if (!ALLOWED_TOUCHES.has(key)) return state;
  const count = (state.preferenceTouches[key] ?? 0) + 1;
  return { ...state, preferenceTouches: { ...state.preferenceTouches, [key]: Math.min(count, 999) } };
}

export type PersonalizationShortcut = {
  id: string;
  title: string;
  reason: string;
  href: string;
};

/** Explainable shortcuts from explicit preference use and saved reading place. Never scores worship. */
export function personalizationShortcuts(input: {
  state: PersonalizationState;
  continueReading: { surahId: number; ayah: number } | null;
  unfinishedDraft: boolean;
}): PersonalizationShortcut[] {
  if (!input.state.enabled) return [];
  const shortcuts: PersonalizationShortcut[] = [];
  if (input.continueReading) {
    shortcuts.push({
      id: "continue-reading",
      title: "Continue reading",
      reason: "You saved a reading place.",
      href: `/quran/${input.continueReading.surahId}?ayahStart=${input.continueReading.ayah}&mode=continueReading`,
    });
  }
  if (input.unfinishedDraft) {
    shortcuts.push({
      id: "resume-draft",
      title: "Resume a saved draft",
      reason: "A reflection draft is still on this device.",
      href: "/compose/plain_note",
    });
  }
  const ranked = Object.entries(input.state.preferenceTouches).sort((a, b) => b[1] - a[1]);
  const map: Record<string, PersonalizationShortcut> = {
    reciter: { id: "reciter", title: "Reciter", reason: "You changed the reciter recently.", href: "/settings/quran" },
    reading: { id: "reading", title: "Reading preferences", reason: "You opened reading preferences recently.", href: "/settings/quran" },
    appearance: { id: "appearance", title: "Appearance", reason: "You changed appearance recently.", href: "/settings/appearance" },
    reminders: { id: "reminders", title: "Reminders", reason: "You changed reminder preferences recently.", href: "/settings/notifications" },
    offline: { id: "offline", title: "Offline storage", reason: "You managed offline reading recently.", href: "/settings/offline" },
    journal: { id: "journal", title: "Journal", reason: "You opened journal preferences recently.", href: "/settings/folders" },
    today: { id: "today", title: "Customize Today", reason: "You changed the Today layout recently.", href: "/settings/customize-today" },
  };
  for (const [key] of ranked) {
    const item = map[key];
    if (item && !shortcuts.some((s) => s.id === item.id)) shortcuts.push(item);
    if (shortcuts.length >= 5) break;
  }
  return shortcuts.slice(0, 5);
}
