export type BookmarkOrder = "newest" | "quran";

type Mark = { surahId: number; ayah: number; createdAt: number };

/** Only how they are shown. What is stored keeps its own order. */
export function sortBookmarks<T extends Mark>(marks: readonly T[], order: BookmarkOrder): T[] {
  return [...marks].sort((a, b) => (order === "newest" ? b.createdAt - a.createdAt : a.surahId - b.surahId || a.ayah - b.ayah));
}
