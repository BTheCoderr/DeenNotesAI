import { describe, expect, it } from "vitest";
import { shareableAyah } from "@shared/ayah-share";

import { arabicSize, CARD_WORDS_LIMIT, shareText, translationSize, wordsForCard } from "./share-text";

const ayah = shareableAyah(1, 1, {
  _quran: { servingMode: "live", offlineReflectionDataset: false },
  key: "1:1",
  verse: { verseKey: "1:1", chapterId: 1, verseNumber: 1, textUthmani: "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ", translations: [{ resourceName: "Sample source", text: "Sample translation" }] },
})!;

describe("what is shared", () => {
  it("leaves private words out unless they were turned on", () => {
    expect(shareText({ ayah, words: "private", wordsLabel: "My reflection", include: false })).toBe(ayah.message);
    expect(shareText({ words: "private", wordsLabel: "My reflection", include: false })).toBe("");
  });
  it("names someone's own words, and keeps the Arabic and its source as they came", () => {
    const text = shareText({ ayah, words: " mine ", wordsLabel: "My reflection", include: true });
    expect(text).toContain("بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ");
    expect(text).toContain("Quran 1:1 · Sample source");
    expect(text.endsWith("My reflection:\nmine")).toBe(true);
  });
  it("shares a statement from the app on its own, or with words marked as someone's own", () => {
    const fact = { title: "38 days until Ramadan", note: "Counted on December 31, 2026." };
    expect(shareText({ fact, words: "private", wordsLabel: "My reflection", include: false })).toBe("38 days until Ramadan\nCounted on December 31, 2026.");
    expect(shareText({ fact, words: "mine", wordsLabel: "My reflection", include: true })).toMatch(/My reflection:\nmine$/);
  });
  it("shortens long words for a picture between words and says so, and leaves short ones alone", () => {
    expect(wordsForCard("short")).toBe("short");
    const long = wordsForCard("mercy and patience ".repeat(60));
    expect(long.length).toBeLessThanOrEqual(CARD_WORDS_LIMIT);
    expect(long).toMatch(/(mercy|and|patience)…$/);
    expect(wordsForCard("x".repeat(900)).length).toBeLessThanOrEqual(CARD_WORDS_LIMIT);
  });
  it("makes the letters smaller for a long ayah, never unreadably small, and keeps every letter", () => {
    const sizes = [50, 300, 600, 1500, 5000].map((n) => arabicSize("ب".repeat(n)));
    expect(sizes).toEqual([29, 25, 21, 18, 18]);
    expect([100, 400, 2000].map((n) => translationSize("a".repeat(n)))).toEqual([19, 17, 15]);
    const arabic = ayah.arabic.repeat(40);
    expect(shareText({ ayah: { ...ayah, arabic, message: arabic }, wordsLabel: "", include: false })).toBe(arabic);
  });
});
