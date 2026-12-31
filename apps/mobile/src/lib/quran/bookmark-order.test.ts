import { expect, it } from "vitest";

import { sortBookmarks } from "./bookmark-order";

it("shows bookmarks by date or in the order of the Quran, and never changes the stored list", () => {
  const stored = [
    { surahId: 18, ayah: 10, createdAt: 2 },
    { surahId: 2, ayah: 255, createdAt: 3 },
    { surahId: 2, ayah: 30, createdAt: 1 },
  ];
  const before = structuredClone(stored);
  expect(sortBookmarks(stored, "newest").map((row) => row.createdAt)).toEqual([3, 2, 1]);
  expect(sortBookmarks(stored, "quran").map((row) => `${row.surahId}:${row.ayah}`)).toEqual(["2:30", "2:255", "18:10"]);
  expect(stored).toEqual(before);
});
