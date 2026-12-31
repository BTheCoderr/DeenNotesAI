import { normalize, tagKey } from "../notes/organize";
import { cleanVerses, type VerseKey } from "./verse-links";

/**
 * How someone has arranged what they kept. The notes stay in their own stores, and this only points at them by id,
 * so an older version of the app still reads every note, and losing this file never loses a word.
 */
export type Folder = { id: string; name: string; createdAt: number; /** Set when a journey made it, so it is listed with the journeys. */ journey?: string };
export type ItemMeta = { folder?: string; tags?: string[]; verses?: VerseKey[]; pinned?: true };
export type LibraryMeta = { version: 1; folders: Folder[]; items: Record<string, ItemMeta> };

export const TAG_LIMIT = 12;
export const FOLDER_NAME_LIMIT = 60;
const TAG_LENGTH = 40;
const FOLDER_LIMIT = 100;

export const emptyMeta = (): LibraryMeta => ({ version: 1, folders: [], items: {} });

const tidy = (value: string, limit: number) => value.replace(/\s+/g, " ").trim().slice(0, limit).trim();
export const cleanTag = (value: string) => tidy(value.replace(/^[#\s]+/, ""), TAG_LENGTH);

function cleanTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out = new Map<string, string>();
  for (const row of input) {
    const tag = typeof row === "string" ? cleanTag(row) : "";
    const key = tagKey(tag);
    if (key && !out.has(key)) out.set(key, tag);
  }
  return [...out.values()].slice(0, TAG_LIMIT);
}

function cleanItem(input: unknown, folders: ReadonlySet<string>): ItemMeta | null {
  if (!input || typeof input !== "object") return null;
  const row = input as Record<string, unknown>;
  const tags = cleanTags(row.tags);
  const verses = cleanVerses(row.verses);
  const item: ItemMeta = {
    ...(typeof row.folder === "string" && folders.has(row.folder) ? { folder: row.folder } : {}),
    ...(tags.length ? { tags } : {}),
    ...(verses.length ? { verses } : {}),
    ...(row.pinned === true ? { pinned: true as const } : {}),
  };
  return Object.keys(item).length ? item : null;
}

export function normalizeMeta(input: unknown): LibraryMeta {
  if (!input || typeof input !== "object") return emptyMeta();
  const row = input as Record<string, unknown>;
  if (row.version !== 1) return emptyMeta();
  const folders: Folder[] = [];
  for (const raw of Array.isArray(row.folders) ? row.folders : []) {
    const id = typeof raw?.id === "string" ? raw.id : "";
    const name = typeof raw?.name === "string" ? tidy(raw.name, FOLDER_NAME_LIMIT) : "";
    if (!id || !name || folders.some((folder) => folder.id === id)) continue;
    folders.push({ id, name, createdAt: Number(raw.createdAt) || 0, ...(typeof raw.journey === "string" ? { journey: raw.journey } : {}) });
  }
  const known = new Set(folders.map((folder) => folder.id));
  const items: LibraryMeta["items"] = {};
  for (const [id, value] of Object.entries((row.items ?? {}) as Record<string, unknown>)) {
    const item = cleanItem(value, known);
    if (item) items[id] = item;
  }
  return { version: 1, folders, items };
}

const sameName = (a: string, b: string) => normalize(a).trim() === normalize(b).trim();

/** Null when the name is empty, already used, or there are too many folders. */
export function addFolder(meta: LibraryMeta, name: string, id: string, now = Date.now(), journey?: string): LibraryMeta | null {
  const clean = tidy(name, FOLDER_NAME_LIMIT);
  if (!clean || sameName(clean, "Inbox") || meta.folders.length >= FOLDER_LIMIT || meta.folders.some((row) => sameName(row.name, clean))) return null;
  return { ...meta, folders: [...meta.folders, { id, name: clean, createdAt: now, ...(journey ? { journey } : {}) }] };
}

export function renameFolder(meta: LibraryMeta, id: string, name: string): LibraryMeta | null {
  const clean = tidy(name, FOLDER_NAME_LIMIT);
  if (!clean || sameName(clean, "Inbox") || meta.folders.some((row) => row.id !== id && sameName(row.name, clean))) return null;
  return { ...meta, folders: meta.folders.map((row) => (row.id === id ? { ...row, name: clean } : row)) };
}

/** What was in the folder goes back to the Inbox. Nothing is deleted. */
export function removeFolder(meta: LibraryMeta, id: string): LibraryMeta {
  const folders = meta.folders.filter((row) => row.id !== id);
  return normalizeMeta({ ...meta, folders });
}

/** Puts a removed folder back, and only the things that have not been filed somewhere else since. */
export function restoreFolder(meta: LibraryMeta, before: LibraryMeta, id: string): LibraryMeta {
  const folder = before.folders.find((row) => row.id === id);
  if (!folder || meta.folders.some((row) => row.id === id)) return meta;
  const items = { ...meta.items };
  for (const [key, item] of Object.entries(before.items)) {
    if (item.folder === id && !items[key]?.folder) items[key] = { ...items[key], folder: id };
  }
  return { ...meta, folders: [...meta.folders, folder], items };
}

export function editItem(meta: LibraryMeta, id: string, patch: { folder?: string | null; tags?: string[]; verses?: string[]; pinned?: boolean }): LibraryMeta {
  const next = cleanItem({ ...meta.items[id], ...patch }, new Set(meta.folders.map((row) => row.id)));
  const items = { ...meta.items };
  if (next) items[id] = next;
  else delete items[id];
  return { ...meta, items };
}

/** Brings over how a guest arranged things. Whatever the account already arranged is left as it is. */
export function mergeGuestMeta(mine: LibraryMeta, guest: LibraryMeta): LibraryMeta {
  let next = mine;
  const moved = new Map<string, string>();
  for (const folder of guest.folders) {
    const same = next.folders.find((row) => row.id === folder.id || sameName(row.name, folder.name));
    if (!same) next = { ...next, folders: [...next.folders, folder] };
    moved.set(folder.id, same?.id ?? folder.id);
  }
  const items = { ...next.items };
  for (const [id, item] of Object.entries(guest.items)) {
    if (!items[id]) items[id] = { ...item, ...(item.folder ? { folder: moved.get(item.folder) } : {}) };
  }
  return normalizeMeta({ ...next, items });
}
