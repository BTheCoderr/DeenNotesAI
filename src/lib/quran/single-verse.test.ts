import { afterEach, expect, it, vi } from "vitest";

import { shareableAyah } from "../../shared/ayah-share";
import { attributedPassage } from "../../shared/ayah-tafsir";

vi.mock("server-only", () => ({}));
import { fetchVerseByKeyFromQuranDotComHttp } from "./quranDotComPublicFetch";

const verse = { id: 6095, verse_number: 5, verse_key: "94:5", chapter_id: 94, text_uthmani: "فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا", translations: [{ resource_id: 20, text: "Sample translation", resource_name: "Sample source", language_name: "english" }] };
const answer = (tafsir: unknown, status = 200) =>
  vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify(url.includes("/tafsirs/") ? { tafsir } : { verse }), { status: url.includes("/tafsirs/") ? status : 200 })));
const load = (tafsirIds?: number[]) => fetchVerseByKeyFromQuranDotComHttp(94, 5, { translationIds: [20], tafsirIds });

afterEach(() => vi.unstubAllGlobals());

it("gives the app everything a share card and the tafsir page check for", async () => {
  answer({ resource_id: 169, resource_name: "Sample tafsir", text: "<p>Sample commentary</p>", verses: { "94:5": {}, "94:6": {} } });
  const dto = await load([169]);
  expect(shareableAyah(94, 5, { key: "94:5", verse: dto, _quran: { servingMode: "live", offlineReflectionDataset: false } })?.translation).toBe("Sample translation");
  expect(attributedPassage("live", { key: "94:5", verse: dto }, "94:5", 169)).toBe("Sample commentary");
});

it("tells an empty commentary apart from one that failed to load", async () => {
  answer({ resource_id: 169, text: "" });
  expect((await load([169])).tafsirs).toBeUndefined();
  answer(null, 500);
  await expect(load([169])).rejects.toThrow();
  answer({ resource_id: 169, text: "x", verses: { "2:1": {} } });
  await expect(load([169])).rejects.toThrow();
});
