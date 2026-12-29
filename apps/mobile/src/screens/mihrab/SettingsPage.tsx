import { useNavigation, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "../../design-system/Button";
import { HeaderBar } from "../../design-system/Chrome";
import { safeBack } from "../../lib/navigation/safe-back";
import { useTheme } from "../../theme/ThemeProvider";

/** One page of the Settings sheet. Close is on every page, Back only on inner ones. */
export function SettingsPage({ title, children, root = false }: { title: string; children: ReactNode; root?: boolean }) {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();

  function close() {
    const sheet = navigation.getParent();
    if (sheet?.canGoBack()) sheet.goBack();
    else router.replace("/(tabs)");
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <HeaderBar sheet title={title} onBack={root ? undefined : () => safeBack(router, navigation, "/settings")} right={<IconButton icon="close" label="Close Settings" onPress={close} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: insets.bottom + 40 }}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
