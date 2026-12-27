import { test, expect } from "vitest";
import { readerSource, validReaderChapter, validDirectory } from "./quran-reader-source";
import { CHAPTER_VERSE_COUNTS } from "./chapter-verse-counts";

test("reader accepts declared live and public data only", () => {
  for (const servingMode of ["public_http", "live"])
    expect(readerSource({ servingMode, offlineReflectionDataset:false })).toBe(true);
  for (const meta of [null, {}, {servingMode:"live",offlineReflectionDataset:true},
    {servingMode:"mock_explicit",offlineReflectionDataset:false}, {servingMode:"mock_fallback",offlineReflectionDataset:true}])
    expect(readerSource(meta)).toBe(false);
});
test("rejects incomplete, mismatched and scaffolded offline chapters", () => {
  const rows = [1,2,3].map(n => ({chapterId:108, verseNumber:n, verseKey:"108:"+n,textUthmani:"اختبار",translations:[]}));
  expect(validReaderChapter(108, rows)).toBe(true);
  expect(validReaderChapter(108, rows.slice(1))).toBe(false);
  for (const patch of [{verseKey:"108:99"}, {chapterId:110}, {textUthmani:"مَوْك تَجْرِيبِيٌّ"}, {translations:[{text:"[mock] demo"}]}])
    expect(validReaderChapter(108, [{...rows[0], ...patch}, ...rows.slice(1)])).toBe(false);
  const directory = CHAPTER_VERSE_COUNTS.map((versesCount,i) => ({id:i+1,versesCount,nameSimple:"test",nameArabic:"اختبار"}));
  expect(validDirectory(directory)).toBe(true);
  expect(validDirectory(directory.slice(1))).toBe(false);
});
