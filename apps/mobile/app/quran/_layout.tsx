import { Stack } from "expo-router";

import { AppBackHeaderButton } from "../../src/components/stack/AppBackHeaderButton";
import { useTheme } from "../../src/theme/ThemeProvider";

const QuranHub = "/(tabs)/quran" as const;

export default function QuranSubgroupLayout() {
  const { c } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.emerald,
        headerShown: true,
        headerLeft: () => <AppBackHeaderButton fallback={QuranHub} />,
      }}
    >
      <Stack.Screen name="notes" options={{ title: "My Ayah Notes" }} />
      <Stack.Screen name="settings" options={{ headerShown: false }} />
      <Stack.Screen name="reading" options={{ title: "Reading modes" }} />
      <Stack.Screen name="[surah]" options={{ headerShown: false }} />
    </Stack>
  );
}
