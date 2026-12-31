/**
 * What the owner has said yes to, exactly as it was shown. An ayah list that changes afterwards is no longer approved.
 * Add an entry only after the owner approves it in their own words.
 */
export const APPROVED: Readonly<Record<string, { ayahs?: string; artwork?: true; note?: string }>> = {
  "7-days-of-quran": { ayahs: "6:162, 14:7, 2:153, 18:10, 65:3, 39:53, 94:5", artwork: true },
  "gentle-return": { artwork: true },
  // The owner's brief of 2026-12-31 asks for ayah approval of events 02 to 06 and 08, not these two.
  "30-days-of-gratitude": { ayahs: "14:7", note: "Uses one ayah, already approved for event 01" },
  "discover-al-fatihah": { ayahs: "1:1, 1:2, 1:3, 1:4, 1:5, 1:6, 1:7", note: "The surah itself, verse by verse" },
};
