import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";

import { EmailUpdatesRow } from "../../src/components/account/EmailUpdatesRow";
import { SignInForm } from "../../src/components/account/SignInForm";
import { deleteAccountOnServer } from "../../src/api/deleteAccount";
import { COPY_ACCOUNT_DELETE_UNAVAILABLE } from "../../src/contracts/review-user-copy";
import { Button } from "../../src/design-system/Button";
import { SearchField } from "../../src/design-system/Fields";
import { Sheet } from "../../src/design-system/Sheet";
import { Text } from "../../src/design-system/Text";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { usePremium } from "../../src/hooks/usePremium";
import { clearAllLocalPersistedAppData } from "../../src/lib/account/clear-local-user-state";
import { usesApple } from "../../src/lib/account/social-sign-in";
import { copyGuestLibrary, hasGuestLibrary } from "../../src/lib/notes/guest-notes";
import { logoutRevenueCatIfConfigured } from "../../src/lib/purchases/revenuecat-bootstrap";
import { supabase } from "../../src/lib/supabase";
import { clearWidgetSnapshot } from "../../src/lib/widget-snapshot";
import { showToast } from "../../src/lib/toast";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";

export default function AccountSettingsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const auth = useMobileSession();
  const { refreshPremiumStatus } = usePremium();
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTyping, setDeleteTyping] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [guestNotes, setGuestNotes] = useState(false);
  const email = auth.session?.user.email ?? null;
  const userId = auth.session?.user.id ?? null;

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void hasGuestLibrary().then((found) => { if (alive) setGuestNotes(found); }).catch(() => {});
    return () => { alive = false; };
  }, [userId]);

  async function bringNotes() {
    if (!userId) return;
    setBusy(true);
    try {
      const { copied, waiting } = await copyGuestLibrary(userId);
      if (waiting) Alert.alert(copied ? `Copied ${copied}` : "Not copied yet", `${waiting === 1 ? "One item was" : `${waiting} items were`} left where it was, because it has an unfinished draft, is full or could not be read. Nothing was lost.`);
      else showToast(copied ? "Your earlier notes are here now" : "They are already here");
    } catch {
      Alert.alert("Could not copy", "Your earlier notes are still on this phone. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    setBusy(true);
    try {
      await logoutRevenueCatIfConfigured().catch(() => {});
      const { error } = await supabase.auth.signOut();
      queryClient.clear();
      await clearWidgetSnapshot();
      if (error) Alert.alert("Sign out incomplete", "Please retry before sharing this device.");
    } catch {
      Alert.alert("Check sign out", "Please try signing out again before sharing this device.");
    } finally {
      setBusy(false);
    }
  }

  async function runDelete() {
    const owner = auth.session?.user.id;
    if (!owner || !supabase || !auth.accessToken || deleteTyping.trim() !== "DELETE") return;
    const withApple = usesApple(auth.session?.user);
    setDeleting(true);
    try {
      await deleteAccountOnServer(auth.accessToken);
      let incomplete = false;
      try { await logoutRevenueCatIfConfigured(); } catch { incomplete = true; }
      try { if ((await supabase.auth.signOut()).error) incomplete = true; } catch { incomplete = true; }
      try { await clearAllLocalPersistedAppData(owner); } catch { incomplete = true; }
      try { await refreshPremiumStatus(); } catch { incomplete = true; }
      queryClient.clear();
      try { await clearWidgetSnapshot(); } catch { incomplete = true; }
      setDeleteOpen(false);
      Alert.alert("Account deleted", [
        incomplete ? "The account was removed. Some device cleanup may need a restart." : "Your account and this account’s local data were removed.",
        withApple ? "To also remove DeenNotes from Sign in with Apple, open iPhone Settings, tap your name, then Sign in with Apple." : "",
      ].filter(Boolean).join("\n\n"));
      router.replace("/settings/account");
    } catch {
      Alert.alert("Could not delete account", COPY_ACCOUNT_DELETE_UNAVAILABLE);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SettingsPage title="Account">
      {email ? (
        <>
          <Text variant="note">{email}</Text>
          <Text variant="secondary" style={{ marginTop: 6, marginBottom: 18 }}>
            Signed in on this phone. Your AI reflections are kept in this account. Notes and recordings stay on the phone.
          </Text>
          {guestNotes ? (
            <>
              <Text variant="secondary" style={{ marginBottom: 10 }}>
                Notes and recordings made before you signed in are kept apart. Bring them in if they are yours.
              </Text>
              <Button kind="quiet" label="Bring in earlier notes" onPress={() => void bringNotes()} disabled={busy} style={{ marginBottom: 10 }} />
            </>
          ) : null}
          {auth.session ? (
            <View style={{ marginBottom: 14 }}>
              <EmailUpdatesRow key={auth.session.user.id} user={auth.session.user} />
            </View>
          ) : null}
          <Button kind="quiet" label={"Sign out"} onPress={() => void signOut()} disabled={busy} />
          <Button kind="destructive" label="Delete account" onPress={() => setDeleteOpen(true)} style={{ marginTop: 8 }} />
        </>
      ) : auth.ready ? (
        <SignInForm onSignedIn={() => showToast("You are signed in")} />
      ) : null}
      <Sheet open={deleteOpen} title="Delete account" canClose={() => !deleting} onClose={() => { setDeleteOpen(false); setDeleteTyping(""); }}>
        <Text variant="note">This removes your account, and the recordings, notes and drafts kept with it on this phone. It cannot be undone.</Text>
        <Text variant="secondary" style={{ marginTop: 10, marginBottom: 14 }}>
          An App Store subscription is separate. Cancel it in your iPhone settings. Type DELETE to confirm.
        </Text>
        <SearchField icon={false} label="Type DELETE to confirm" placeholder="DELETE" value={deleteTyping} onChangeText={setDeleteTyping} autoCapitalize="characters" autoCorrect={false} />
        <Button label="Keep my account" onPress={() => setDeleteOpen(false)} disabled={deleting} style={{ marginTop: 14 }} />
        <Button kind="destructive" label={deleting ? "Deleting…" : "Delete account"} onPress={() => void runDelete()} disabled={deleting || deleteTyping.trim() !== "DELETE"} />
      </Sheet>
    </SettingsPage>
  );
}
