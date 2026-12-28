import { Stack } from "expo-router";

import { AppBackHeaderButton } from "../../src/components/stack/AppBackHeaderButton";
import { light } from "../../src/theme/tokens";

const headerSurface = light.bg;
const QuranHub = "/(tabs)/quran" as const;

export default function QuranSubgroupLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: headerSurface },
        headerTintColor: light.emerald,
        headerShown: true,
        headerLeft: () => <AppBackHeaderButton fallback={QuranHub} />,
      }}
    >
      <Stack.Screen name="notes" options={{ title: "My Ayah Notes" }} />
      <Stack.Screen name="settings" options={{ title: "Quran Preferences" }} />
      <Stack.Screen name="reading" options={{ title: "Reading modes" }} />
      <Stack.Screen name="[surah]" options={{ title: "Reader" }} />
    </Stack>
  );
}
