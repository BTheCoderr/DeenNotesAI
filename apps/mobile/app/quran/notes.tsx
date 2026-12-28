import { Redirect } from "expo-router";

/** Old ayah notes list. Every note now lives in Reflect, which can show ayah notes alone. */
export default function AyahNotesRedirect() {
  return <Redirect href="/(tabs)/reflect?show=ayah" />;
}
