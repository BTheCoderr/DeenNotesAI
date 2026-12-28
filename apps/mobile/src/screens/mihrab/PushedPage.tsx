import { useNavigation, useRouter, type Href } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeaderBar } from "../../design-system/Chrome";
import { safeBack } from "../../lib/navigation/safe-back";
import { useTheme } from "../../theme/ThemeProvider";

/** A plain page opened from a tab: fixed header, one scrolling column. */
export function PushedPage({ title, fallback, children }: { title: string; fallback: Href; children: ReactNode }) {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <HeaderBar title={title} onBack={() => safeBack(router, navigation, fallback)} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 40 }}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
