/**
 * What the owner has said yes to, exactly as it was shown. An ayah list that changes afterwards is no longer approved.
 * Add an entry only after the owner approves it in their own words.
 */
export const APPROVED: Readonly<Record<string, { ayahs?: string; artwork?: true; note?: string }>> = {
  "7-days-of-quran": { ayahs: "6:162, 14:7, 2:153, 18:10, 65:3, 39:53, 94:5", artwork: true },
  // Below: ayahs of events 02 to 06 and 08 and pictures of 03 to 10, approved by the owner on 2026-12-31.
  "gentle-return": { ayahs: "29:69, 2:152, 4:110, 13:28, 11:115, 12:87, 59:18", artwork: true },
  "prepare-for-ramadan": { ayahs: "2:183, 2:185, 2:186", artwork: true },
  "ramadan-companion": { ayahs: "2:185, 2:186", artwork: true },
  "last-ten-nights": { ayahs: "97:1, 2:186, 25:74, 3:8", artwork: true },
  "after-ramadan": { ayahs: "41:30, 3:8", artwork: true },
  "30-days-of-gratitude": { ayahs: "14:7", artwork: true, note: "Uses one ayah, already approved for event 01" },
  "quran-journal": { ayahs: "96:1", artwork: true },
  "discover-al-fatihah": { ayahs: "1:1, 1:2, 1:3, 1:4, 1:5, 1:6, 1:7", artwork: true, note: "The surah itself, verse by verse" },
  "month-of-reflection": { artwork: true },
};
