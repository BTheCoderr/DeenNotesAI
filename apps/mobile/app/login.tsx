import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SignInForm } from "../src/components/account/SignInForm";
import { HeaderBar } from "../src/design-system/Chrome";
import { safeBack } from "../src/lib/navigation/safe-back";
import { useTheme } from "../src/theme/ThemeProvider";

export default function LoginScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const [creating, setCreating] = useState(mode === "create");
  const leave = () => safeBack(router, navigation, "/(tabs)");
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <HeaderBar title={creating ? "Create account" : "Sign in"} onBack={leave} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 12, paddingBottom: insets.bottom + 24 }}>
          <SignInForm startWith={creating ? "create" : "signIn"} onMode={(next) => setCreating(next === "create")} onSignedIn={leave} onLater={leave} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
