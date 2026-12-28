import * as Linking from "expo-linking";
import { useState } from "react";
import { View } from "react-native";

import { COPY_ACCOUNT_SYNC_UNAVAILABLE } from "../../contracts/review-user-copy";
import { Button } from "../../design-system/Button";
import { SearchField } from "../../design-system/Fields";
import { ErrorNote } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { getLegalPrivacyUrl, getLegalTermsUrl } from "../../lib/purchases/expo-extra";
import { supabase } from "../../lib/supabase";

/** Email and password, for people who already have a DeenNotes account. */
export function SignInForm({ onSignedIn }: { onSignedIn: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (!supabase) return setError(COPY_ACCOUNT_SYNC_UNAVAILABLE);
    if (!email.trim() || !password) return setError("Enter your email and password.");
    setBusy(true);
    try {
      const { error: refused } = await supabase.auth.signInWithPassword({ email: email.trim(), password: password.trim() });
      if (refused) setError(refused.message);
      else onSignedIn();
    } catch {
      setError("Sign in needs a connection. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 12 }}>
      <Text variant="note">You do not need an account to read, pray or write notes.</Text>
      <Text variant="secondary">An account keeps your AI reflections, so you can open them on the web too. Notes and recordings stay on this phone.</Text>
      {supabase ? (
        <>
          <View style={{ height: 6 }} />
          <SearchField icon={false} label="Email" placeholder="Email" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username" autoComplete="email" returnKeyType="next" value={email} onChangeText={setEmail} editable={!busy} />
          <SearchField icon={false} label="Password" placeholder="Password" secureTextEntry textContentType="password" autoComplete="current-password" returnKeyType="go" value={password} onChangeText={setPassword} onSubmitEditing={() => void submit()} editable={!busy} />
          {error ? <ErrorNote>{error}</ErrorNote> : null}
          <Button label="Sign in" onPress={() => void submit()} disabled={busy} busy={busy} />
        </>
      ) : (
        <ErrorNote>{COPY_ACCOUNT_SYNC_UNAVAILABLE}</ErrorNote>
      )}
      <Text variant="small" center>
        By signing in you agree to the{" "}
        <Text variant="small" tone="emerald" accessibilityRole="link" onPress={() => void Linking.openURL(getLegalTermsUrl()).catch(() => {})}>
          Terms
        </Text>{" "}
        and the{" "}
        <Text variant="small" tone="emerald" accessibilityRole="link" onPress={() => void Linking.openURL(getLegalPrivacyUrl()).catch(() => {})}>
          Privacy policy
        </Text>
        .
      </Text>
    </View>
  );
}
