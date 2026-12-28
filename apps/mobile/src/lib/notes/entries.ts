import { searchText } from "@shared/ayah-note";
import type { Href } from "expo-router";

export type NoteFilter = "all" | "ayah" | "khutbah" | "notes";

/** One row in Reflect, wherever it is kept. */
export type NoteEntry = {
  id: string;
  kind: Exclude<NoteFilter, "all">;
  heading: string;
  body: string;
  at: number;
  href: Href;
  /** Present for notes that live only on this phone. Resolves to an undo. */
  remove?: () => Promise<() => Promise<void>>;
};

export function filterEntries(entries: readonly NoteEntry[], filter: NoteFilter, query: string): NoteEntry[] {
  const needle = searchText(query);
  return entries.filter(
    (row) => (filter === "all" || row.kind === filter) && (!needle || searchText(`${row.heading} ${row.body}`).includes(needle)),
  );
}
