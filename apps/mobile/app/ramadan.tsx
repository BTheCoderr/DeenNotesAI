import { useNavigation, useRouter } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { usePrayerRamadan } from "../src/api/hooks/usePrayerRamadan";
import { usePrayerToday } from "../src/api/hooks/usePrayerToday";
import { RamadanCompanion } from "../src/components/ramadan/RamadanCompanion";
import { ScreenErrorBoundary } from "../src/components/ScreenErrorBoundary";
import { HeaderBar } from "../src/design-system/Chrome";
import { safeBack } from "../src/lib/navigation/safe-back";
import { useTheme } from "../src/theme/ThemeProvider";

export default function RamadanScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const { data } = usePrayerToday();
  const query = usePrayerRamadan({ enabled: true });
  return (
    <ScreenErrorBoundary scope="ramadan">
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <HeaderBar title="Ramadan" onBack={() => safeBack(router, navigation, "/(tabs)/prayer")} />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 40 }}>
            <RamadanCompanion today={data?.ok ? data : null} query={query} />
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </ScreenErrorBoundary>
  );
}
