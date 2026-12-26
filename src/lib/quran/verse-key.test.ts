import { describe, expect, it } from "vitest";
import { checkedVerseKey, CHAPTER_VERSE_COUNTS } from "./chapter-verse-counts";
import { extractQuranRefsFromPlainText } from "./extract-quran-refs";

describe("verse key integrity", () => {
  it("checks both sides of every chapter boundary", () => {
    expect(CHAPTER_VERSE_COUNTS).toHaveLength(114);
    CHAPTER_VERSE_COUNTS.forEach((count, i) => {
      expect(checkedVerseKey(i + 1, count)).toBe(`${i + 1}:${count}`);
      expect(checkedVerseKey(i + 1, count + 1)).toBeNull();
    });
    expect(checkedVerseKey(2, 1.5)).toBeNull();
    expect(checkedVerseKey(1.5, 1)).toBeNull();
  });
  it("excludes clocks and bare timestamps from fallback extraction", () => {
    expect(extractQuranRefsFromPlainText("Quran 12:30 pm, 04:18, 12:30, Quran 2:255.1")).toEqual([]);
    expect(extractQuranRefsFromPlainText("Surah 2:255 and Qur’an 2:255")).toEqual([{ chapter: 2, verse: 255 }]);
  });
});
