import { searchText } from "@shared/ayah-note";
import type { Href } from "expo-router";

export type NoteKind = "ayah" | "khutbah" | "notes" | "dua" | "bookmark";
export type NoteFilter = "all" | NoteKind;

/** One row in Reflect, wherever it is kept. */
export type NoteEntry = {
  /** The same every time for the same thing, whichever store it comes from. */
  id: string;
  kind: NoteKind;
  heading: string;
  body: string;
  at: number;
  href: Href;
  /** Everything the row does not show, for search. */
  search?: string;
  /** The ayahs this belongs to by nature, before any the person linked. */
  verses?: readonly string[];
  /** Present for notes that live only on this phone. Resolves to an undo. */
  remove?: () => Promise<() => Promise<void>>;
};

export function filterEntries<T extends NoteEntry>(entries: readonly T[], filter: NoteFilter, query: string): T[] {
  const needle = searchText(query);
  return entries.filter(
    (row) => (filter === "all" || row.kind === filter) && (!needle || searchText(`${row.heading} ${row.body}`).includes(needle)),
  );
}
