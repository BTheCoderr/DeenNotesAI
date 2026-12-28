import { useNavigation, useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PrayerMonthCalendar } from "../src/components/prayer/PrayerMonthCalendar";
import { ScreenErrorBoundary } from "../src/components/ScreenErrorBoundary";
import { HeaderBar } from "../src/design-system/Chrome";
import { safeBack } from "../src/lib/navigation/safe-back";
import { useTheme } from "../src/theme/ThemeProvider";

export default function PrayerCalendarScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  return (
    <ScreenErrorBoundary scope="prayer-calendar">
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <HeaderBar title="Calendar" onBack={() => safeBack(router, navigation, "/(tabs)/prayer")} />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 40 }}>
          <PrayerMonthCalendar />
        </ScrollView>
      </View>
    </ScreenErrorBoundary>
  );
}
