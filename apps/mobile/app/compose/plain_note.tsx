import { useNavigation } from "expo-router/react-navigation";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { Button } from "../../src/design-system/Button";
import { HeaderBar } from "../../src/design-system/Chrome";
import { NoteInput } from "../../src/design-system/Fields";
import { ErrorNote } from "../../src/design-system/Status";
import { Text } from "../../src/design-system/Text";
import { useAutosave } from "../../src/hooks/useAutosave";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { readComposeDraft, writeComposeDraft } from "../../src/lib/compose-draft-storage";
import { safeBack } from "../../src/lib/navigation/safe-back";
import { setActivityFlag } from "../../src/lib/purchases/activity-flags";
import { appendLocalReflection } from "../../src/lib/reflection-library";
import { showToast } from "../../src/lib/toast";
import { haptic } from "../../src/theme/haptics";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function PlainNoteScreen() {
  const auth = useMobileSession();
  if (!auth.ready) return null;
  const owner = auth.session?.user.id ?? null;
  return (
    <ScreenErrorBoundary scope="plain-note">
      <PlainNote key={owner ?? "guest"} owner={owner} />
    </ScreenErrorBoundary>
  );
}

/** Free, on this phone, with no account and no AI. The draft survives leaving the screen. */
function PlainNote({ owner }: { owner: string | null }) {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const [body, setBody] = useState("");
  const [restored, setRestored] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const typed = useRef(false);
  const draft = useAutosave((text) => writeComposeDraft(owner, "plain_note", text), 350);

  useEffect(() => {
    setActivityFlag("composing", true);
    let alive = true;
    void readComposeDraft(owner, "plain_note").then((saved) => {
      if (!alive || !saved || typed.current) return;
      setBody(saved);
      setRestored(true);
    });
    return () => {
      alive = false;
      setActivityFlag("composing", false);
    };
  }, [owner]);

  async function keep() {
    const text = body.trim();
    if (!text || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await appendLocalReflection({ title: "Personal note", short_summary: null, main_reminder: text, note_type: "plain", created_at: new Date().toISOString() });
      draft.cancel();
      await writeComposeDraft(owner, "plain_note", "").catch(() => {});
      haptic("success");
      showToast("Kept on this phone");
      router.dismissTo("/(tabs)/reflect");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  /** Optional. The words go with the person, and nothing is sent until they ask on the next screen. */
  async function shape() {
    await draft.flush();
    await writeComposeDraft(owner, "paste_notes", body).catch(() => {});
    router.push("/compose/paste_notes");
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <HeaderBar title="New note" onBack={() => safeBack(router, navigation, "/(tabs)/reflect")} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 16 }}>
          <NoteInput
            label="Note"
            autoFocus
            minHeight={220}
            scrollEnabled={false}
            placeholder="A dua, a question, something you heard"
            value={body}
            onChangeText={(text) => {
              typed.current = true;
              setBody(text);
              draft.change(text);
            }}
          />
          <Text variant="small" accessibilityLiveRegion="polite" style={{ marginTop: 8, marginHorizontal: 2 }}>
            {body.trim() && (restored || draft.state === "saved") ? "Draft kept on this phone" : "Stays on this phone"}
          </Text>
          {failed ? <ErrorNote>That did not save. Your words are still here, so you can try again.</ErrorNote> : null}
        </ScrollView>
        <View style={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 14) }}>
          <Button label={failed ? "Try again" : "Keep this note"} busy={busy} disabled={!body.trim()} onPress={() => void keep()} />
          {body.trim() ? <Button kind="text" label="Shape it with AI" onPress={() => void shape()} /> : null}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
