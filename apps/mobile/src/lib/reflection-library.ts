import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "./owner-scope";
import { supabase } from "./supabase";
import { markTodayRhythm } from "./today-rhythm-storage";

/**
 * Client-side reflection rows; replace with Supabase list when session + RLS land.
 * Shape aligns loosely with web note list DTOs for future swap-in.
 */
export type ReflectionLibraryItem = {
  id: string;
  title: string;
  short_summary: string | null;
  /** For list cards (Supabase synced) */
  main_reminder: string | null;
  note_type: string | null;
  created_at: string;
  /** Where the row was created before cloud sync */
  source: "local" | "supabase";
};

export const REFLECTION_LIBRARY_KEY = "deennotes.mobile.reflectionLibrary.v1";

function sortByDateDesc(a: ReflectionLibraryItem, b: ReflectionLibraryItem): number {
  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
}

async function currentOwner(): Promise<string | null> {
  const result = await supabase?.auth.getSession();
  return result?.data.session?.user.id ?? null;
}

/** Screens pass the owner they were opened for, so a change of account can never read or write the wrong list. */
type Owner = string | null | undefined;
const ownerOr = async (owner: Owner) => (owner === undefined ? currentOwner() : owner);

function parseLibrary(raw: string | null): ReflectionLibraryItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: ReflectionLibraryItem[] = [];
    for (const row of parsed) {
      if (!row || typeof row !== "object") continue;
      const o = row as Partial<ReflectionLibraryItem>;
      if (typeof o.id === "string" && typeof o.title === "string" && typeof o.created_at === "string") {
        out.push({
          id: o.id,
          title: o.title,
          short_summary: typeof o.short_summary === "string" || o.short_summary === null ? o.short_summary : null,
          main_reminder: typeof o.main_reminder === "string" || o.main_reminder === null ? o.main_reminder : null,
          note_type: typeof o.note_type === "string" ? o.note_type : null,
          created_at: o.created_at,
          source: o.source === "supabase" ? "supabase" : "local",
        });
      }
    }
    return out.sort(sortByDateDesc);
  } catch {
    return [];
  }
}

export async function readReflectionLibrary(expected?: string | null): Promise<ReflectionLibraryItem[]> {
  try {
    const owner = await ownerOr(expected);
    const key = scopedStorageKey(REFLECTION_LIBRARY_KEY, owner);
    const scoped = await AsyncStorage.getItem(key);
    if (scoped) return parseLibrary(scoped);
    if (owner) return [];
    const legacy = await AsyncStorage.getItem(REFLECTION_LIBRARY_KEY);
    if (!legacy) return [];
    await AsyncStorage.setItem(key, legacy);
    await AsyncStorage.removeItem(REFLECTION_LIBRARY_KEY);
    return parseLibrary(legacy);
  } catch {
    return [];
  }
}

export async function writeReflectionLibrary(next: ReflectionLibraryItem[], owner?: string | null): Promise<void> {
  await AsyncStorage.setItem(scopedStorageKey(REFLECTION_LIBRARY_KEY, await ownerOr(owner)), JSON.stringify(next));
}

function readable(raw: string): boolean {
  try {
    return Array.isArray(JSON.parse(raw));
  } catch {
    return false;
  }
}

let edits: Promise<unknown> = Promise.resolve();
/** Every change to the list runs after the one before it, so none is lost. */
function edit(expected: Owner, change: (list: ReflectionLibraryItem[]) => ReflectionLibraryItem[]): Promise<void> {
  const next = edits.then(async () => {
    const owner = await ownerOr(expected);
    const key = scopedStorageKey(REFLECTION_LIBRARY_KEY, owner);
    // Fails here, before anything is written, when the phone cannot read the list.
    const raw = await AsyncStorage.getItem(key);
    if (raw && !readable(raw)) await AsyncStorage.setItem(`${key}:damaged`, raw);
    await writeReflectionLibrary(change(await readReflectionLibrary(owner)), owner);
  });
  edits = next.catch(() => {});
  return next;
}

export function newReflectionId(): string {
  return `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Optional: append a local draft when compose saves (future). */
export async function appendLocalReflection(
  item: Omit<ReflectionLibraryItem, "source" | "id"> & { id?: string },
  owner?: string | null,
): Promise<ReflectionLibraryItem> {
  const row: ReflectionLibraryItem = {
    id: item.id ?? newReflectionId(),
    title: item.title,
    short_summary: item.short_summary ?? null,
    main_reminder: item.main_reminder ?? null,
    note_type: item.note_type ?? null,
    created_at: item.created_at,
    source: "local",
  };
  await edit(owner, (list) => [row, ...list.filter((x) => x.id !== row.id)].sort(sortByDateDesc));
  void markTodayRhythm("reflection");
  return row;
}

/** A plain note's text. Older notes kept it in the summary field. */
export function localNoteText(item: ReflectionLibraryItem): string {
  return (item.main_reminder ?? item.short_summary ?? "").trim();
}

/** Rewrites the text of a note kept on this phone. */
export function updateLocalReflectionText(id: string, text: string, owner?: string | null): Promise<void> {
  return edit(owner, (list) =>
    list.map((row) => (row.id !== id ? row : row.main_reminder !== null ? { ...row, main_reminder: text } : { ...row, short_summary: text })),
  );
}

export function removeLocalReflection(id: string, owner?: string | null): Promise<void> {
  return edit(owner, (list) => list.filter((row) => row.id !== id));
}

export async function clearReflectionLibrary(owner: string): Promise<void> {
  const key = scopedStorageKey(REFLECTION_LIBRARY_KEY, owner);
  await AsyncStorage.removeItem(key);
  await AsyncStorage.removeItem(`${key}:damaged`);
}
