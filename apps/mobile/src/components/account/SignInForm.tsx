import type { User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import { useState } from "react";
import { View } from "react-native";

import { COPY_ACCOUNT_SYNC_UNAVAILABLE } from "../../contracts/review-user-copy";
import { Button } from "../../design-system/Button";
import { SearchField } from "../../design-system/Fields";
import { Row } from "../../design-system/Row";
import { ErrorNote } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { accountErrorText, accountFormProblem, alreadyHasAccount } from "../../lib/account/account-form";
import { emailUpdatesChoice } from "../../lib/account/email-updates";
import { isNewAccount } from "../../lib/account/social-sign-in";
import { CANONICAL_SITE_ORIGIN, PASSWORD_RESET_URL } from "../../lib/legal-urls";
import { getLegalPrivacyUrl, getLegalTermsUrl } from "../../lib/purchases/expo-extra";
import { usePremium } from "../../hooks/usePremium";
import { supabase } from "../../lib/supabase";
import { EmailUpdatesRow } from "./EmailUpdatesRow";
import { SocialSignIn } from "./SocialSignIn";

type Mode = "signIn" | "create";

/** Sign in, or make an account. Both use the same email and password as the website. */
export function SignInForm({ onSignedIn, onLater, onMode, startWith = "signIn" }: { onSignedIn: () => void; onLater?: () => void; onMode?: (mode: Mode) => void; startWith?: Mode }) {
  const { isPremium, purchasesAvailable, openPaywall } = usePremium();
  const [mode, setMode] = useState<Mode>(startWith);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  /** Someone who joined with Apple or Google, and so has not been asked about news yet. */
  const [newUser, setNewUser] = useState<User | null>(null);
  /** Off until someone turns it on. It never affects whether the account is made. */
  const [news, setNews] = useState(false);
  const creating = mode === "create";

  function switchTo(next: Mode) {
    setMode(next);
    onMode?.(next);
    setError(null);
    setSentTo(null);
  }

  async function submit() {
    setError(null);
    if (!supabase) return setError(COPY_ACCOUNT_SYNC_UNAVAILABLE);
    const problem = accountFormProblem(mode, email, password);
    if (problem) return setError(problem);
    setBusy(true);
    const details = { email: email.trim(), password: password.trim() };
    try {
      if (creating) {
        const { data, error: refused } = await supabase.auth.signUp({ ...details, options: { emailRedirectTo: `${CANONICAL_SITE_ORIGIN}/login`, data: emailUpdatesChoice(news) } });
        if (refused) setError(accountErrorText(refused));
        else if (data.session) setReady(true);
        else if (alreadyHasAccount(data.user)) {
          setPassword("");
          switchTo("signIn");
          setError("You already have an account with that email. Sign in, or reset your password if you forgot it.");
        }
        else {
          setPassword("");
          setSentTo(details.email);
        }
      } else {
        const { error: refused } = await supabase.auth.signInWithPassword(details);
        if (refused) setError(accountErrorText(refused));
        else onSignedIn();
      }
    } catch (thrown) {
      setError(accountErrorText(thrown));
    } finally {
      setBusy(false);
    }
  }

  function signedInWithProvider(user: User) {
    if (!isNewAccount(user)) return onSignedIn();
    setNewUser(user);
    setReady(true);
  }

  if (ready) {
    return (
      <View style={{ gap: 12 }}>
        <Text variant="title">Your account is ready</Text>
        <Text variant="secondary">It includes five free AI reflections, saved to your account. Reading the Quran, basic prayer times and your own notes are always free.</Text>
        {newUser ? <EmailUpdatesRow user={newUser} /> : null}
        <Button label="Continue" onPress={onSignedIn} />
        {purchasesAvailable && !isPremium ? <Button kind="text" label="See what Plus adds" onPress={() => openPaywall("general")} /> : null}
      </View>
    );
  }

  if (sentTo) {
    return (
      <View style={{ gap: 12 }}>
        <Text variant="note">Check your email</Text>
        <Text variant="secondary">We sent a link to {sentTo}. Open it, then come back and sign in. If it is not there in a few minutes, look in your spam folder.</Text>
        <Button label="Go to sign in" onPress={() => switchTo("signIn")} />
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <Text variant="note">You do not need an account to read, pray or write notes.</Text>
      <Text variant="secondary">{creating ? "A free account includes five AI reflections and keeps them for you on the web too. Notes and recordings stay on this phone." : "An account keeps your AI reflections, so you can open them on the web too. Notes and recordings stay on this phone."}</Text>
      {supabase ? (
        <>
          <View style={{ height: 6 }} />
          <SocialSignIn creating={creating} busy={busy} onBusy={setBusy} onError={setError} onSignedIn={signedInWithProvider} />
          <SearchField icon={false} label="Email" placeholder="Email" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username" autoComplete="email" returnKeyType="next" value={email} onChangeText={setEmail} editable={!busy} />
          <SearchField icon={false} label="Password" placeholder="Password" secureTextEntry textContentType={creating ? "newPassword" : "password"} autoComplete={creating ? "new-password" : "current-password"} returnKeyType="go" value={password} onChangeText={setPassword} onSubmitEditing={() => void submit()} editable={!busy} />
          {creating ? <Text variant="small">At least 8 characters.</Text> : null}
          {creating ? <Row first kind="switch" title="Email me news about DeenNotes" sub="Optional. You can turn it off in Account" value={news} disabled={busy} onPress={() => setNews(!news)} /> : null}
          {error ? <ErrorNote>{error}</ErrorNote> : null}
          <Button label={creating ? "Create account" : "Sign in"} onPress={() => void submit()} disabled={busy} busy={busy} />
          <Button kind="text" label={creating ? "I already have an account" : "Create an account"} onPress={() => switchTo(creating ? "signIn" : "create")} disabled={busy} />
          {creating ? null : <Button kind="text" label="Forgot your password?" onPress={() => void Linking.openURL(PASSWORD_RESET_URL).catch(() => setError("The page did not open. Please try again."))} disabled={busy} />}
        </>
      ) : (
        <ErrorNote>{COPY_ACCOUNT_SYNC_UNAVAILABLE}</ErrorNote>
      )}
      <Text variant="small" center>
        By {creating ? "creating an account" : "signing in"} you agree to the{" "}
        <Text variant="small" tone="emerald" accessibilityRole="link" onPress={() => void Linking.openURL(getLegalTermsUrl()).catch(() => {})}>
          Terms
        </Text>{" "}
        and the{" "}
        <Text variant="small" tone="emerald" accessibilityRole="link" onPress={() => void Linking.openURL(getLegalPrivacyUrl()).catch(() => {})}>
          Privacy policy
        </Text>
        .
      </Text>
      {onLater ? <Button kind="text" label="Not now" onPress={onLater} /> : null}
    </View>
  );
}
