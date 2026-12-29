import { Stack } from "expo-router";

/** Every Quran page draws its own header. */
export default function QuranSubgroupLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
