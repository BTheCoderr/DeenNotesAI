import { expect, test } from "vitest";
import { shareableAyah } from "./ayah-share";
import { normalizeRhythm, visibleRhythm } from "./today-rhythm";

const verse = { chapterId: 94, verseNumber: 5, verseKey: "94:5", textUthmani: "اختبار",
  translations: [{ resourceName: "Test edition", text: "Test content" }] };
const raw = { _quran: { servingMode: "live", offlineReflectionDataset: false }, key: "94:5", verse, note: "secret" };
test("share contains only public text, a matching reference and attribution", () => {
  const card = shareableAyah(94, 5, raw);
  expect(card?.message).toContain("94:5 · Test edition");
  expect(card?.message).not.toContain("secret");
  for (const bad of [{ key: "94:6" }, { _quran: { servingMode: "mock", offlineReflectionDataset: false } },
    { _quran: { servingMode: "live", offlineReflectionDataset: true } },
    ...[{ verseNumber: 6 }, { chapterId: 93 }, { verseKey: "94:6" }, { translations: [] },
      { translations: [{ text: "text" }] }, { textUthmani: "<b>اختبار</b>" }].map(p => ({ verse: { ...verse, ...p } }))])
    expect(shareableAyah(94, 5, { ...raw, ...bad })).toBeNull();
});
test("rest hides Salah without counting it toward completion or losing it", () => {
  const state = normalizeRhythm({ version: 1, day: "day", marked: ["salah", "quran"] }, "day");
  expect(visibleRhythm(state, true)).toEqual({ ids: ["quran", "reflection"], complete: false });
  expect(state.marked).toContain("salah");
  state.marked = ["quran", "reflection"];
  expect(visibleRhythm(state, true).complete).toBe(true);
  expect(visibleRhythm(state, false).complete).toBe(false);
});

test("translation footnotes and ordinary vocabulary are distinct from mock data", () => {
  const render = (text: string) => shareableAyah(94, 5, { ...raw, verse: { ...verse,
    translations: [{ resourceName: "Test edition", text }] } });
  expect(render('mock &amp; test<sup foot_note="1">1</sup>')?.translation).toBe("mock & test");
  expect(render("a &lt; b &gt; c &copy;")?.translation).toBe("a < b > c ©");
  expect(render("[mock] test")).toBeNull();
  expect(render("<script>test</script>")).toBeNull();
});
