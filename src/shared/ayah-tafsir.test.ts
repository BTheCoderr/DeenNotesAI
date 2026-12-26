import { expect, it } from "vitest";
import { attributedPassage, liveSources } from "./ayah-tafsir";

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
