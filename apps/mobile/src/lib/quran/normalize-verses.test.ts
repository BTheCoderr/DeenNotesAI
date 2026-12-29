import { describe, expect, it } from "vitest";

import { normalizeChapterVerses, readableTranslationText } from "./normalize-verses";

describe("quran translation normalization", () => {
  it("cleans Al-Fatihah footnote markup in cached chapters", () => {
    const payload = normalizeChapterVerses({
      verses: [
        {
          id: 1,
          verseNumber: 1,
          verseKey: "1:1",
          chapterId: 1,
          textUthmani: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ",
          translations: [{ text: "In the name of Allah, the Entirely Merciful, the Especially Merciful.<sup foot_note=195932>1</sup>", resourceName: "Saheeh International" }],
        },
        {
          id: 2,
          verseNumber: 2,
          verseKey: "1:2",
          chapterId: 1,
          textUthmani: "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ",
          translations: [{ text: "[All] praise is [due] to Allah, Lord of the worlds -<sup foot_note=195931>2</sup>", resourceName: "Saheeh International" }],
        },
      ],
    });
    expect(payload.verses[0]?.textUthmani).toBe("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ");
    expect(payload.verses[0]?.translations[0]?.text).toBe("In the name of Allah, the Entirely Merciful, the Especially Merciful.");
    expect(payload.verses[1]?.translations[0]?.text).toBe("[All] praise is [due] to Allah, Lord of the worlds -");
    expect(payload.verses[0]?.translations[0]?.footnotes?.[0]?.id).toBe("195932");
  });

  it("keeps playback and reader text identical after cleanup", () => {
    const raw = "Mercy&nbsp;remains.<sup foot_note=1>1</sup>";
    expect(readableTranslationText(raw)).toBe("Mercy remains.");
    expect(readableTranslationText(undefined)).toBe("");
  });
});
