import { useNavigation } from "expo-router/react-navigation";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COPY_ACCOUNT_SYNC_UNAVAILABLE } from "../src/contracts/review-user-copy";
import { Button } from "../src/design-system/Button";
import { HeaderBar } from "../src/design-system/Chrome";
import { NoteInput } from "../src/design-system/Fields";
import { ErrorNote } from "../src/design-system/Status";
import { Text } from "../src/design-system/Text";
import { safeBack } from "../src/lib/navigation/safe-back";
import { getLegalPrivacyUrl, getLegalTermsUrl } from "../src/lib/purchases/expo-extra";
import { supabase } from "../src/lib/supabase";
import { useTheme } from "../src/theme/ThemeProvider";

export default function LoginScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { c, gutter } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit() {
    setErr(null);
    if (!supabase) {
      setErr(COPY_ACCOUNT_SYNC_UNAVAILABLE);
      return;
    }
    const e = email.trim();
    const p = password.trim();
    if (!e || !p) {
      setErr("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: e, password: p });
      if (error) {
        setErr(error.message);
        return;
      }
      router.replace("/(tabs)/reflect");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
      <HeaderBar title="Sign in" onBack={() => safeBack(router, navigation, "/(tabs)")} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ flex: 1, paddingHorizontal: gutter, paddingTop: 12, gap: 14 }}>
          <Text variant="heading">Sign in to sync</Text>
          <Text variant="secondary">Use your DeenNotes account to sync reflections with the web.</Text>
          {!supabase ? (
            <ErrorNote>{COPY_ACCOUNT_SYNC_UNAVAILABLE}</ErrorNote>
          ) : (
            <>
              <NoteInput
                label="Email"
                placeholder="Email"
                autoCapitalize="none"
                keyboardType="email-address"
                autoCorrect={false}
                value={email}
                onChangeText={setEmail}
                editable={!busy}
              />
              <NoteInput
                label="Password"
                placeholder="Password"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                editable={!busy}
              />
              {err ? <ErrorNote>{err}</ErrorNote> : null}
              <Button label="Continue" onPress={() => void onSubmit()} disabled={busy} busy={busy} />
            </>
          )}
          <View style={{ flex: 1 }} />
          <Text variant="small" center>
            By continuing you agree to our{" "}
            <Text variant="small" tone="emerald" onPress={() => void Linking.openURL(getLegalTermsUrl()).catch(() => {})}>
              Terms of Use
            </Text>
            {" "}and acknowledge the{" "}
            <Text variant="small" tone="emerald" onPress={() => void Linking.openURL(getLegalPrivacyUrl()).catch(() => {})}>
              Privacy Policy
            </Text>
            .
          </Text>
          <Pressable accessibilityRole="button" onPress={() => safeBack(router, navigation, "/(tabs)")} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text variant="action" tone="emerald" center>Not now</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
