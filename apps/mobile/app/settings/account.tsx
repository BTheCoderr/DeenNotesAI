import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, View } from "react-native";

import { deleteAccountOnServer } from "../../src/api/deleteAccount";
import { COPY_ACCOUNT_DELETE_UNAVAILABLE } from "../../src/contracts/review-user-copy";
import { Button } from "../../src/design-system/Button";
import { NoteInput } from "../../src/design-system/Fields";
import { Row, Section } from "../../src/design-system/Row";
import { Sheet } from "../../src/design-system/Sheet";
import { Text } from "../../src/design-system/Text";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { usePremium } from "../../src/hooks/usePremium";
import { clearAllLocalPersistedAppData } from "../../src/lib/account/clear-local-user-state";
import { logoutRevenueCatIfConfigured } from "../../src/lib/purchases/revenuecat-bootstrap";
import { supabase } from "../../src/lib/supabase";
import { clearWidgetSnapshot } from "../../src/lib/widget-snapshot";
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
  const email = auth.session?.user.email ?? null;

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
      Alert.alert("Account deleted", incomplete ? "The account was removed. Some device cleanup may need a restart." : "Your account and this account’s local data were removed.");
      router.replace("/login");
    } catch {
      Alert.alert("Could not delete account", COPY_ACCOUNT_DELETE_UNAVAILABLE);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SettingsPage title="Account">
      <Section title="Profile" top={8}>
        <Text variant="secondary">{email ?? "You are using DeenNotes as a guest."}</Text>
        <Text variant="small">{email ? "Reflections sync with your account." : "Sign in to sync reflections."}</Text>
      </Section>
      {!email ? <Button label="Sign in" onPress={() => router.push("/login")} /> : null}
      {email ? (
        <View style={{ gap: 10, marginTop: 16 }}>
          <Button kind="quiet" label={busy ? "Signing out…" : "Sign out"} onPress={() => void signOut()} disabled={busy} />
          <Button kind="destructive" label="Delete account" onPress={() => setDeleteOpen(true)} />
        </View>
      ) : null}
      <Row title="Privacy" sub="What stays on this device" onPress={() => router.push("/settings/privacy")} />
      <Sheet open={deleteOpen} title="Delete your account?" canClose={() => !deleting} onClose={() => { setDeleteOpen(false); setDeleteTyping(""); }}>
        <Text variant="secondary">This removes the signed-in account and this account’s local recordings, notes, and drafts. Type DELETE to confirm.</Text>
        <NoteInput label="Type DELETE to confirm" value={deleteTyping} onChangeText={setDeleteTyping} autoCapitalize="characters" />
        <Button kind="destructive" label={deleting ? "Deleting…" : "Delete permanently"} onPress={() => void runDelete()} disabled={deleting || deleteTyping.trim() !== "DELETE"} />
      </Sheet>
    </SettingsPage>
  );
}
