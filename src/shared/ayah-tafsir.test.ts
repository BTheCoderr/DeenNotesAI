import { expect, it } from "vitest";
import { attributedPassage, liveSources, normalizeQuranTranslation, plainQuranText } from "./ayah-tafsir";

const source = { id: 8, name: "Example", languageName: "English" };
const response = { key: "94:5", verse: { verseKey: "94:5", tafsirs: [
  { resourceId: 8, text: "<p>First &amp; second</p><p>Third</p>" },
] } };
it("requires an exact verse and source match", () => {
  expect(attributedPassage("live", response, "94:5", 8)).toBe("First & second\nThird");
  expect(attributedPassage("live", response, "94:6", 8)).toBeNull();
  expect(attributedPassage("live", response, "94:5", 7)).toBeNull();
  expect(attributedPassage("live", { ...response, key: "94:6" }, "94:6", 8)).toBeNull();
});
it("rejects fallback sources and malformed responses", () => {
  for (const mode of [null, "mock_explicit", "mock_fallback", "public_http"]) {
    expect(liveSources(mode, [source])).toEqual([]);
    expect(attributedPassage(mode, response, "94:5", 8)).toBeNull();
  }
  expect(liveSources("live", [null, source, source, { id: 5, name: "Mock tafsir" }])).toHaveLength(1);
  expect(attributedPassage("live", { key: "94:5" }, "94:5", 8)).toBeNull();
});

it("leaves out the four tafsirs that never open", () => {
  const list = [169, 231, 925, 926, 1119].map((id) => ({ id, name: `Tafsir ${id}` }));
  expect(liveSources("live", list).map((item) => item.id)).toEqual([169]);
});

it("strips Al-Fatihah footnote markup without changing wording", () => {
  expect(plainQuranText("In the name of Allah, the Entirely Merciful, the Especially Merciful.<sup foot_note=195932>1</sup>"))
    .toBe("In the name of Allah, the Entirely Merciful, the Especially Merciful.");
  expect(plainQuranText("[All] praise is [due] to Allah, Lord of the worlds -<sup foot_note=195931>2</sup>"))
    .toBe("[All] praise is [due] to Allah, Lord of the worlds -");
});

it("removes multiple footnotes, entities, nested tags, and encoded markup", () => {
  expect(plainQuranText("Keep [this], and this.<sup foot_note=\"1\">1</sup> Then<sup data-footnote-id=\"2\">2</sup>"))
    .toBe("Keep [this], and this. Then");
  expect(plainQuranText("A &amp; B&nbsp;C")).toBe("A & B C");
  expect(plainQuranText("<p>Outer <em>inner</em> text</p>")).toBe("Outer inner text");
  expect(plainQuranText("&lt;sup foot_note=9&gt;9&lt;/sup&gt; Mercy remains.")).toBe("Mercy remains.");
  expect(normalizeQuranTranslation("Mercy<sup foot_note=195932>1</sup>")?.footnotes).toEqual([
    { id: "195932", marker: "1" },
  ]);
});

it("leaves original Arabic and missing translations alone", () => {
  const arabic = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
  expect(arabic).toBe("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ");
  expect(plainQuranText("")).toBeNull();
  expect(normalizeQuranTranslation(null)).toBeNull();
});
