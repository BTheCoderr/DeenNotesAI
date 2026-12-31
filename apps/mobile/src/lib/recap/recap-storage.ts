import AsyncStorage from "@react-native-async-storage/async-storage";
import { checkedVerseKey } from "@shared/chapter-verse-counts";
import { rhythmDayKey } from "@shared/today-rhythm";

import { scopedStorageKey } from "../owner-scope";
import { currentOwner } from "../quran-continue-reading";

export const RECAP_KEY = "deennotes.mobile.weekly-recap.v1";

/** The first and last ayah someone stopped at in a surah on one day. */
export type Stretch = [from: number, to: number];
export type RecapState = {
  version: 1;
  /** Off until someone turns it on. Turning it off erases what was noted. */
  reading: boolean;
  /** Day, then surah number. Only the last two weeks are ever kept. */
  days: Record<string, Record<string, Stretch>>;
  /** A line someone wrote for the week ahead. */
  ahead?: { text: string; at: number };
};

export const AHEAD_LIMIT = 280;
const KEEP_DAYS = 14;
export const emptyRecap = (): RecapState => ({ version: 1, reading: false, days: {} });

/** The local day, some days before `now`. */
export function dayBefore(now: number, days: number): string {
  const date = new Date(now);
  return rhythmDayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - days));
}

export function parseRecap(raw: string | null): RecapState {
  try {
    const row = JSON.parse(raw ?? "null") as Partial<RecapState> | null;
    if (!row || row.version !== 1) return emptyRecap();
    const next: RecapState = { version: 1, reading: row.reading === true, days: {} };
    if (next.reading) {
      for (const [day, surahs] of Object.entries(row.days ?? {})) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !surahs || typeof surahs !== "object") continue;
        for (const [surah, stretch] of Object.entries(surahs)) {
          if (!Array.isArray(stretch) || !checkedVerseKey(Number(surah), stretch[0]) || !checkedVerseKey(Number(surah), stretch[1]) || stretch[0] > stretch[1]) continue;
          (next.days[day] ??= {})[surah] = [stretch[0], stretch[1]];
        }
      }
    }
    if (typeof row.ahead?.text === "string" && row.ahead.text.trim() && Number.isFinite(row.ahead.at)) next.ahead = { text: row.ahead.text.slice(0, AHEAD_LIMIT), at: row.ahead.at };
    return next;
  } catch {
    return emptyRecap();
  }
}

/** Throws when the phone cannot read it, so an unreadable week is never shown as an empty one. */
export async function readRecap(owner: string | null): Promise<RecapState> {
  return parseRecap(await AsyncStorage.getItem(scopedStorageKey(RECAP_KEY, owner)));
}

let edits: Promise<unknown> = Promise.resolve();
export function editRecap(owner: string | null, change: (state: RecapState) => RecapState): Promise<RecapState> {
  const next = edits.then(async () => {
    const before = await readRecap(owner);
    const after = change(before);
    if (after !== before) await AsyncStorage.setItem(scopedStorageKey(RECAP_KEY, owner), JSON.stringify(after));
    return after;
  });
  edits = next.catch(() => {});
  return next;
}

export const setReadingNotes = (owner: string | null, on: boolean) => editRecap(owner, (state) => ({ ...state, reading: on, days: on ? state.days : {} }));
export const setAhead = (owner: string | null, text: string, now = Date.now()) =>
  editRecap(owner, (state) => {
    const words = text.slice(0, AHEAD_LIMIT);
    if ((state.ahead?.text ?? "") === words) return state;
    const next = { ...state };
    if (words.trim()) next.ahead = { text: words, at: now };
    else delete next.ahead;
    return next;
  });

export function addReading(state: RecapState, surah: number, ayah: number, now: number): RecapState {
  if (!state.reading || !checkedVerseKey(surah, ayah)) return state;
  const today = dayBefore(now, 0);
  const oldest = dayBefore(now, KEEP_DAYS - 1);
  const had = state.days[today]?.[surah];
  if (had && had[0] <= ayah && ayah <= had[1]) return state;
  const days = Object.fromEntries(Object.entries(state.days).filter(([day]) => day >= oldest && day <= today));
  days[today] = { ...days[today], [surah]: had ? [Math.min(had[0], ayah), Math.max(had[1], ayah)] : [ayah, ayah] };
  return { ...state, days };
}

/** Called as someone reads. It does nothing unless they turned it on, and it never gets in the way of reading. */
export async function noteReading(surah: number, ayah: number, now = Date.now()): Promise<void> {
  try {
    await editRecap(await currentOwner(), (state) => addReading(state, surah, ayah, now));
  } catch {
    /* The place in the Quran is saved on its own. */
  }
}
