import type { ImageSourcePropType } from "react-native";

/** Finished campaign pictures, packed with the app so they open without a connection. A new campaign uses the drawn arch until its picture is ready. */
const ART: Record<string, ImageSourcePropType> = {
  "7-days-of-quran": require("../../../assets/events/7-days-of-quran.jpg"),
  "gentle-return": require("../../../assets/events/gentle-return.jpg"),
  "prepare-for-ramadan": require("../../../assets/events/prepare-for-ramadan.jpg"),
  "ramadan-companion": require("../../../assets/events/ramadan-companion.jpg"),
  "last-ten-nights": require("../../../assets/events/last-ten-nights.jpg"),
  "after-ramadan": require("../../../assets/events/after-ramadan.jpg"),
  "30-days-of-gratitude": require("../../../assets/events/30-days-of-gratitude.jpg"),
  "quran-journal": require("../../../assets/events/quran-journal.jpg"),
  "discover-al-fatihah": require("../../../assets/events/discover-al-fatihah.jpg"),
  "month-of-reflection": require("../../../assets/events/month-of-reflection.jpg"),
};
export const journeyArt = (slug: string): ImageSourcePropType | null => ART[slug] ?? null;
