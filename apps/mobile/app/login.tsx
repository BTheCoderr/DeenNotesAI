import { useNavigation, useRouter } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SignInForm } from "../src/components/account/SignInForm";
import { Button } from "../src/design-system/Button";
import { HeaderBar } from "../src/design-system/Chrome";
import { safeBack } from "../src/lib/navigation/safe-back";
import { useTheme } from "../src/theme/ThemeProvider";

export default function LoginScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const leave = () => safeBack(router, navigation, "/(tabs)");
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <HeaderBar title="Sign in" onBack={leave} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 12, paddingBottom: insets.bottom + 24 }}>
          <SignInForm onSignedIn={leave} />
          <Button kind="text" label="Not now" onPress={leave} style={{ marginTop: 12 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
