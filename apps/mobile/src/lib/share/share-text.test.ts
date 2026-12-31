import { describe, expect, it } from "vitest";
import { shareableAyah } from "@shared/ayah-share";

import { shareText } from "./share-text";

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
});
