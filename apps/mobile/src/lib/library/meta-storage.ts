import AsyncStorage from "@react-native-async-storage/async-storage";

import { scopedStorageKey } from "../owner-scope";
import { editItem, emptyMeta, normalizeMeta, type ItemMeta, type LibraryMeta } from "./meta";

export const LIBRARY_META_KEY = "deennotes.mobile.library.v1";

const listeners = new Set<() => void>();
export function subscribeLibrary(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function readLibraryMeta(owner: string | null): Promise<LibraryMeta> {
  try {
    const raw = await AsyncStorage.getItem(scopedStorageKey(LIBRARY_META_KEY, owner));
    return raw ? normalizeMeta(JSON.parse(raw)) : emptyMeta();
  } catch {
    return emptyMeta();
  }
}

/** A later version of the app arranged this. It is left exactly as it is, because this version cannot read all of it. */
export class NewerLibraryError extends Error {
  constructor() {
    super("This library was arranged in a newer version of DeenNotes");
  }
}

let edits: Promise<unknown> = Promise.resolve();
/** Edits run one after another. Resolves to the state before and after, for Undo. A damaged file is set aside, never written over. */
export function editLibrary(owner: string | null, change: (meta: LibraryMeta) => LibraryMeta): Promise<{ before: LibraryMeta; after: LibraryMeta }> {
  const next = edits.then(async () => {
    const key = scopedStorageKey(LIBRARY_META_KEY, owner);
    const raw = await AsyncStorage.getItem(key);
    let before = emptyMeta();
    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw);
        const version = (parsed as { version?: unknown } | null)?.version;
        if (typeof version === "number" && version > 1) throw new NewerLibraryError();
        if (version !== 1) throw new Error("Unknown library version");
        before = normalizeMeta(parsed);
      } catch (error) {
        if (error instanceof NewerLibraryError) throw error;
        await AsyncStorage.setItem(`${key}:damaged`, raw);
      }
    }
    const after = change(before);
    if (after !== before) await AsyncStorage.setItem(key, JSON.stringify(after));
    return { before, after };
  });
  edits = next.catch(() => {});
  void next.then(() => listeners.forEach((listener) => listener())).catch(() => {});
  return next;
}

/** For after a note is deleted. Resolves to a function that arranges it again as it was. */
export async function forgetArrangement(owner: string | null, id: string): Promise<() => Promise<void>> {
  let kept: ItemMeta | undefined;
  await editLibrary(owner, (meta) => {
    kept = meta.items[id];
    if (!kept) return meta;
    const items = { ...meta.items };
    delete items[id];
    return { ...meta, items };
  });
  return async () => {
    const item = kept;
    if (item) await editLibrary(owner, (meta) => editItem(meta, id, { ...item, ...meta.items[id] }));
  };
}

/** Deletes a note and how it was arranged. Undo brings both back. */
export async function removeWithArrangement(owner: string | null, id: string, remove: () => Promise<() => Promise<void>>): Promise<() => Promise<void>> {
  const undoNote = await remove();
  const undoPlace = await forgetArrangement(owner, id).catch(() => async () => {});
  return async () => {
    await undoNote();
    await undoPlace();
  };
}
