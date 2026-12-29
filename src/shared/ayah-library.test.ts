import { expect, it } from "vitest";
import { ayahNoteKey, localVerseKey, searchText, readAyahNote, encodeAyahNote } from "./ayah-note";
import { attributedPassage } from "./ayah-tafsir";

it("lists only valid notes belonging to the current reader", () => {
  const key = ayahNoteKey("a:b",94,5);
  expect(localVerseKey("a:b",key)).toEqual({ chapter: 94, verse: 5 });
  expect(localVerseKey(null,key)).toBeNull();
  expect(localVerseKey("a",key)).toBeNull();
  expect(localVerseKey(null,"deennotes.ayah.v1:guest:108:99")).toBeNull();
  expect(() => ayahNoteKey(null,108,99)).toThrow();
  expect(readAyahNote('{"version":1,"body":"old"}')).toBe("old");
  expect(readAyahNote(encodeAyahNote("new"))).toBe("new");
  expect(searchText("الصَّبْر  ٩٤:٥")).toBe("الصبر 94:5");
});

it("decodes punctuation and removes style and footnote artifacts", () => {
  const text = '<style>p{color:red}</style><p>&ldquo;A&#x2014;B&#33;&rdquo;<sup data-footnote-id="5">5</sup></p>';
  const verse = { verseKey: "94:5", tafsirs: [{ resourceId: 1, text }] };
  expect(attributedPassage("live", { key: "94:5", verse }, "94:5", 1)).toBe("“A—B!”");
});
