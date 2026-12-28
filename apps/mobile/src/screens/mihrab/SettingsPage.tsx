import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { HeaderBar } from "../../design-system/Chrome";
import { useTheme } from "../../theme/ThemeProvider";

/** Mihrab layout for pushed settings sub-screens. */
export function SettingsPage({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const { c, gutter } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
      <HeaderBar title={title} onBack={() => router.back()} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 40 }}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}