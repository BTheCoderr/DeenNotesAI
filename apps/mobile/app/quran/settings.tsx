import { Redirect } from "expo-router";

/** Old Quran preference entry. The reader keeps its own Aa control; everything else lives in Settings. */
export default function QuranSettingsRedirect() {
  return <Redirect href="/settings/quran" />;
}
