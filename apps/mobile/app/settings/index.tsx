import { useQueryClient } from "@tanstack/react-query";
import { clearWidgetSnapshot } from "../../src/lib/widget-snapshot";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ComponentProps } from "react";
import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import type { Href } from "expo-router";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { deleteAccountOnServer } from "../../src/api/deleteAccount";
import {
  COPY_ACCOUNT_DELETE_UNAVAILABLE,
  COPY_RESTORE_INCOMPLETE,
  COPY_SUBSCRIPTIONS_UNAVAILABLE,
} from "../../src/contracts/review-user-copy";
import { useMobileAppearanceControl } from "../../src/hooks/useMobileAppearance";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { usePremium } from "../../src/hooks/usePremium";
import { clearAllLocalPersistedAppData } from "../../src/lib/account/clear-local-user-state";
import { logoutRevenueCatIfConfigured } from "../../src/lib/purchases/revenuecat-bootstrap";
import { supabase } from "../../src/lib/supabase";
import { QIBLA_ROUTE, WIDGET_PREFERENCES_ROUTE } from "../../src/contracts/nav";
import { Button } from "../../src/design-system/Button";
import { Mark } from "../../src/design-system/Mark";
import { NoteInput } from "../../src/design-system/Fields";
import { Row, Section as DsSection } from "../../src/design-system/Row";
import { Sheet } from "../../src/design-system/Sheet";
import { Text as MihrabText } from "../../src/design-system/Text";
import { useTheme } from "../../src/theme/ThemeProvider";
import {
  border,
  bronze,
  cardBg,
  emerald,
  fontSerifHeading,
  fontSizes,
  ink,
  muted,
  radii,
  spacing,
  stone,
} from "../../src/theme";

type Ion = ComponentProps<typeof Ionicons>["name"];

const ONBOARDING_KEY = "deennotes.mobile.onboarding.v1";
const DELETE_CONFIRM_PHRASE = "DELETE";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <DsSection title={title} top={26}>{children}</DsSection>;
}

function ChevRow({
  icon,
  title,
  subtitle,
  href,
  onPress,
  first,
}: {
  icon: Ion;
  title: string;
  subtitle?: string;
  href?: Href;
  onPress?: () => void;
  first?: boolean;
}) {
  const router = useRouter();
  const { c } = useTheme();
  const go = onPress ?? (href ? () => router.push(href) : undefined);
  if (!go) return null;
  return (
    <Row
      first={!!first}
      title={title}
      sub={subtitle}
      leading={<Ionicons name={icon} size={22} color={c.emerald} />}
      onPress={go}
    />
  );
}

function appearanceSubtitle(mode: "light" | "dark" | "auto"): string {
  if (mode === "dark") return "Dark";
  if (mode === "auto") return "Match system";
  return "Light";
}

export default function SettingsIndexScreen() {
  const { c, gutter } = useTheme();
  const queryClient = useQueryClient();
  const { appearance, setAppearance } = useMobileAppearanceControl();
  const router = useRouter();
  const auth = useMobileSession();
  const {
    openPaywall,
    isPremium,
    purchasesAvailable,
    restorePurchases,
    refreshPremiumStatus,
  } = usePremium();
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTyping, setDeleteTyping] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  async function replayOnboarding() {
    await AsyncStorage.removeItem(ONBOARDING_KEY);
    router.replace("/onboarding");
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
      Alert.alert("Check sign out", "Session or widget cleanup may be incomplete.");
    } finally {
      setBusy(false);
    }
  }

  async function runAccountDeletion() {
    const owner = auth.session?.user.id;
    if (!owner || !supabase || !auth.accessToken) {
      Alert.alert("Not signed in", "Sign in again, then delete your account if you still want to.");
      return;
    }
    if (deleteTyping.trim() !== DELETE_CONFIRM_PHRASE) return;

    setDeletingAccount(true);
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
      setDeleteTyping("");
      Alert.alert("Account deleted", incomplete ? "Server deletion succeeded. Device cleanup may be incomplete. Restart and check sign-in and local data." : "Your account was removed. This account’s local recordings, ayah notes and drafts were removed.", [
        { text: "OK", onPress: () => router.replace("/login") },
      ]);
    } catch {
      Alert.alert("Could not delete account", COPY_ACCOUNT_DELETE_UNAVAILABLE);
    } finally {
      setDeletingAccount(false);
    }
  }

  async function onRestorePurchases() {
    if (!purchasesAvailable) {
      Alert.alert("Restore purchases", COPY_SUBSCRIPTIONS_UNAVAILABLE);
      return;
    }
    setRestoring(true);
    try {
      const active = await restorePurchases();
      if (active) {
        Alert.alert(
          "DeenNotes Plus is active",
          "Your subscription was restored. Thank you for supporting calmer Quran, prayer, and reflection.",
        );
      } else {
        Alert.alert(
          "No active subscription found",
          "We didn’t find an active DeenNotes Plus entitlement on this Apple ID for this device. If you subscribed with a different Apple ID or the purchase is pending, sign in correctly or wait a moment and try again.",
        );
      }
    } catch {
      Alert.alert("Couldn't restore", COPY_RESTORE_INCOMPLETE);
    } finally {
      setRestoring(false);
    }
  }

  function onSubscriptionPress() {
    if (!purchasesAvailable) {
      Alert.alert("Subscriptions", COPY_SUBSCRIPTIONS_UNAVAILABLE);
      return;
    }
    if (isPremium) {
      Alert.alert(
        "DeenNotes Plus",
        "Thank you — your privileges are active. Manage or cancel anytime in Settings → Apple ID → Subscriptions.",
      );
      return;
    }
    openPaywall("general");
  }

  const email = auth.ready ? auth.session?.user?.email : null;
  const signedIn = Boolean(auth.ready && auth.accessToken && email);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: spacing.xxl, gap: 8 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <MihrabText variant="title" style={{ marginTop: 8 }}>
          Settings
        </MihrabText>

        <Section title="Premium">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="DeenNotes Plus privileges"
            onPress={() => {
              if (!purchasesAvailable) {
                Alert.alert("DeenNotes Plus", COPY_SUBSCRIPTIONS_UNAVAILABLE);
                return;
              }
              if (isPremium) {
                Alert.alert(
                  "DeenNotes Plus",
                  "Your privileges are active. Thank you for supporting calmer reflection.",
                );
                return;
              }
              openPaywall("general");
            }}
            style={{ flexDirection: "row", gap: 14, alignItems: "center", paddingVertical: 12 }}
          >
            <Mark height={48} label="Mihrab bookmark" />
            <View style={{ flex: 1, gap: 4 }}>
              <MihrabText variant="subheading">{isPremium ? "Plus · active" : "DeenNotes Plus"}</MihrabText>
              <MihrabText variant="secondary">
                {isPremium
                  ? "Thank you for supporting DeenNotes."
                  : purchasesAvailable
                    ? "Offline surah audio and recording tools."
                    : COPY_SUBSCRIPTIONS_UNAVAILABLE}
              </MihrabText>
            </View>
          </Pressable>
        </Section>

        <Section title="Account">
          {signedIn ? (
            <View style={{ flexDirection: "row", gap: 14, alignItems: "flex-start", paddingVertical: 12 }}>
              <Ionicons name="person-outline" size={22} color={c.emerald} />
              <View style={{ flex: 1, gap: 4 }}>
                <MihrabText variant="rowTitle">{email}</MihrabText>
                <MihrabText variant="rowSub">Reflections sync with DeenNotes on this device.</MihrabText>
              </View>
            </View>
          ) : (
            <ChevRow
              icon="person-outline"
              title="Account"
              subtitle="Sign in to sync reflections across devices."
              href="/login"
            />
          )}
          <ChevRow
            icon="card-outline"
            title="Subscription"
            subtitle={isPremium ? "DeenNotes Plus active" : "View plans and pricing"}
            onPress={onSubscriptionPress}
          />
          <Row
            title="Restore purchases"
            sub="Reconnect App Store receipts to this device."
            leading={<Ionicons name="refresh-outline" size={22} color={c.emerald} />}
            onPress={() => void onRestorePurchases()}
            trailing={restoring ? <ActivityIndicator color={c.emerald} /> : undefined}
          />

          {signedIn ? (
            <View style={{ marginTop: 12, gap: 10 }}>
              <Button label={busy ? "Signing out…" : "Sign out"} kind="quiet" onPress={() => void signOut()} disabled={busy} busy={busy} />
              <Button
                kind="destructive"
                label="Delete account"
                onPress={() => setDeleteOpen(true)}
                hint="Permanently removes your profile, synced reflections, and sign-in."
              />
              <MihrabText variant="small">
                Apple subscriptions are managed separately in Settings → Apple ID → Subscriptions.
              </MihrabText>
            </View>
          ) : null}
        </Section>

        <Section title="Preferences">
          <ChevRow
            icon="time-outline"
            title="Prayer preferences"
            subtitle="Prayer times, reminders, location, and calculation method"
            href="/settings/prayer"
          />
          <ChevRow
            icon="book-outline"
            title="Quran preferences"
            subtitle="Reading language, focus mode, recitation, and Ramadan prep"
            href="/quran/settings"
          />
          <ChevRow
            icon="school-outline"
            title="Learning mode"
            subtitle="Gentler copy for people new to Islam"
            href="/settings/learning-mode"
          />
          <ChevRow
            icon="grid-outline"
            title="Widget preferences"
            subtitle="Next prayer, reflection continuity, and home screen context"
            href={WIDGET_PREFERENCES_ROUTE}
          />
          <ChevRow
            icon="moon-outline"
            title="Appearance"
            subtitle={appearanceSubtitle(appearance)}
            onPress={() => {
              Alert.alert("Appearance", "Choose how DeenNotes looks on this device.", [
                { text: "Light", onPress: () => setAppearance("light") },
                { text: "Dark", onPress: () => setAppearance("dark") },
                { text: "Match system", onPress: () => setAppearance("auto") },
                { text: "Cancel", style: "cancel" },
              ]);
            }}
          />
          <ChevRow
            icon="location-outline"
            title="Location"
            subtitle="City, country, and precise location settings"
            href="/settings/location"
          />
        </Section>

        <Section title="Worship">
          <ChevRow
            icon="compass-outline"
            title="Qibla compass"
            subtitle="Direction of prayer from your location"
            href={QIBLA_ROUTE}
          />
          <ChevRow icon="calendar-outline" title="Hijri calendar" subtitle="Islamic calendar overlays" href="/settings/hijri" />
          <ChevRow
            icon="moon-outline"
            title="Ramadan settings"
            subtitle="Tarawīh rhythm & fasting context"
            href="/settings/hijri"
          />
        </Section>

        <Section title="Quran">
          <ChevRow
            icon="library-outline"
            title="Reading & translation hub"
            subtitle="Shortcuts into reading, narration, and offline cache"
            href="/settings/quran"
          />
          <ChevRow icon="archive-outline" title="Offline reading" subtitle="Cached surahs on-device" href="/settings/offline" />
        </Section>

        <Section title="Reflection">
          <ChevRow
            icon="chatbubble-ellipses-outline"
            title="Chat history"
            subtitle="AI threads beside your reflections"
            href="/(tabs)/reflect"
          />
          <ChevRow
            icon="reader-outline"
            title="Reflection history"
            subtitle="Saved reflections from Reflect"
            href="/(tabs)/reflect"
          />
          <ChevRow icon="folder-outline" title="Folders" subtitle="Organise your library" href="/settings/folders" />
          <ChevRow icon="mic-outline" title="Recordings" subtitle="Khutbah & on-device audio" href="/settings/recordings" />
        </Section>

        <Section title="Support">
          <ChevRow icon="information-circle-outline" title="About" href="/settings/about" />
          <ChevRow icon="mail-outline" title="Feedback" href="/settings/feedback" />
          <ChevRow icon="paper-plane-outline" title="Invite a friend" href="/settings/invite" />
          <ChevRow icon="help-circle-outline" title="FAQ" href="/settings/faq" />
          <ChevRow icon="shield-outline" title="Privacy" href="/settings/privacy" />
          <ChevRow icon="document-text-outline" title="Terms" href="/settings/terms" />
        </Section>

        <Button kind="text" label="Replay onboarding" onPress={() => void replayOnboarding()} style={{ alignSelf: "center", marginTop: 12 }} />
        {__DEV__ ? (
          <Button kind="text" label="Internal navigation audit" onPress={() => router.push("/internal/navigation-audit")} style={{ opacity: 0.8 }} />
        ) : null}
        {__DEV__ ? (
          <Button kind="text" label="Internal QA checklist" onPress={() => router.push("/internal/qa")} style={{ opacity: 0.8 }} />
        ) : null}
      </ScrollView>

      <Sheet
        open={deleteOpen}
        title="Delete your account?"
        canClose={() => !deletingAccount}
        onClose={() => {
          setDeleteOpen(false);
          setDeleteTyping("");
        }}
      >
        <MihrabText variant="secondary">
          This removes your DeenNotes profile, saved share cards, onboarding profile, and synced reflections from our
          servers. This permanently deletes this account’s local recordings, markers, ayah notes and drafts. Scheduled
          reminders, Rest mode, shared planner data, preferences, guest data, older unassigned recordings and other
          accounts’ libraries stay on this device. This cannot be undone.
        </MihrabText>
        <MihrabText variant="small" style={{ marginTop: 10 }}>
          Active Apple subscriptions remain with Apple until you cancel in Settings → Apple ID → Subscriptions.
        </MihrabText>
        <MihrabText variant="small" style={{ marginTop: 16, fontWeight: "700" }}>
          Type DELETE to confirm
        </MihrabText>
        <NoteInput
          label="Type DELETE to confirm account deletion"
          placeholder="DELETE"
          autoCapitalize="characters"
          autoCorrect={false}
          value={deleteTyping}
          editable={!deletingAccount}
          onChangeText={setDeleteTyping}
          minHeight={48}
        />
        <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
          <Button
            kind="quiet"
            label="Cancel"
            onPress={() => {
              if (!deletingAccount) {
                setDeleteOpen(false);
                setDeleteTyping("");
              }
            }}
            disabled={deletingAccount}
            style={{ flex: 1 }}
          />
          <Button
            kind="destructive"
            label={deletingAccount ? "Deleting…" : "Delete permanently"}
            onPress={() => void runAccountDeletion()}
            disabled={deletingAccount || deleteTyping.trim() !== DELETE_CONFIRM_PHRASE}
            busy={deletingAccount}
            style={{ flex: 1 }}
          />
        </View>
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: stone },
  scroll: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.lg },

  screenTitle: {
    fontFamily: fontSerifHeading,
    fontSize: fontSizes.xxl,
    fontWeight: "600",
    color: ink,
    marginTop: spacing.sm,
  },

  plusCard: {
    margin: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: "rgba(184,134,11,0.35)",
    backgroundColor: "rgba(184,134,11,0.06)",
    padding: spacing.lg,
    gap: spacing.sm,
  },
  plusCardBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  plusCardBrandText: {
    flex: 1,
    gap: spacing.xs,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: "rgba(18,122,99,0.12)",
    borderWidth: 1,
    borderColor: "rgba(18,122,99,0.25)",
  },
  badgeTxt: { fontSize: fontSizes.xs, fontWeight: "800", color: emerald },
  plusTitle: { fontFamily: fontSerifHeading, fontSize: fontSizes.xl, fontWeight: "600", color: ink },
  plusSub: { fontSize: fontSizes.sm, color: muted, lineHeight: 22 },
  plusHint: { fontSize: fontSizes.xs, fontWeight: "800", color: bronze, marginTop: spacing.xs },

  section: { gap: spacing.sm },
  sectionK: {
    fontSize: 11,
    fontWeight: "800",
    color: bronze,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginLeft: 4,
  },
  sectionCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: border,
    backgroundColor: cardBg,
    overflow: "hidden",
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: border,
    gap: spacing.md,
  },
  rowLast: { borderBottomWidth: 0 },
  rowIconWrap: { width: 28, alignItems: "center" },
  rowTxt: { flex: 1 },
  rowTitle: { fontSize: fontSizes.md, fontWeight: "700", color: ink },
  rowSub: { fontSize: fontSizes.sm, color: muted, marginTop: 2, lineHeight: 18 },

  accountBlock: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: border,
    gap: spacing.md,
  },

  signOut: {
    marginHorizontal: spacing.md,
    marginVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: border,
    backgroundColor: stone,
  },
  signOutDisabled: { opacity: 0.6 },
  signOutTxt: { fontWeight: "800", fontSize: fontSizes.md, color: ink },

  deleteHint: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: border,
  },
  deleteHintTxt: { fontWeight: "800", fontSize: fontSizes.sm, color: "#b45309" },
  deleteHintSub: { fontSize: fontSizes.xs, color: muted, lineHeight: 18, marginTop: 4 },

  deleteModalScrim: {
    flex: 1,
    backgroundColor: "rgba(28,25,23,0.45)",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  deleteModalCard: {
    backgroundColor: cardBg,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: border,
  },
  deleteModalTitle: { fontFamily: fontSerifHeading, fontSize: fontSizes.xl, fontWeight: "600", color: ink },
  deleteModalBody: { fontSize: fontSizes.sm, color: muted, lineHeight: 22 },
  deleteModalBodySmall: { fontSize: fontSizes.xs, color: muted, lineHeight: 18 },
  deleteTypeK: { fontSize: fontSizes.xs, fontWeight: "800", color: ink, marginTop: spacing.sm },
  deleteInput: {
    borderWidth: 1,
    borderColor: border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSizes.md,
    color: ink,
    fontWeight: "700",
    backgroundColor: stone,
    marginTop: spacing.xs,
  },
  deleteModalRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  deleteCancelBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: border,
    backgroundColor: stone,
  },
  deleteCancelTxt: { fontWeight: "800", color: ink, fontSize: fontSizes.sm },
  deleteDangerBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    borderRadius: radii.pill,
    backgroundColor: "#b91c1c",
  },
  deleteDangerTxt: { fontWeight: "800", color: "#fff", fontSize: fontSizes.sm },
  deleteBtnDisabled: { opacity: 0.45 },

  footerLink: { alignSelf: "center", paddingVertical: spacing.lg },
  footerLinkTxt: { fontWeight: "800", color: emerald, fontSize: fontSizes.sm },
});
