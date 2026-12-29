import { Redirect } from "expo-router";

/** Old reading-mode picker. The Quran tab holds Surahs, Juz and Continue; the reader handles ranges from its own links. */
export default function QuranReadingRedirect() {
  return <Redirect href="/(tabs)/quran" />;
}
