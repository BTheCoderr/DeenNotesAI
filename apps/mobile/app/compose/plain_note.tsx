import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { Button } from "../../src/design-system/Button";
import { HeaderBar } from "../../src/design-system/Chrome";
import { NoteInput } from "../../src/design-system/Fields";
import { Text } from "../../src/design-system/Text";
import { appendLocalReflection } from "../../src/lib/reflection-library";
import { readComposeDraft, writeComposeDraft } from "../../src/lib/compose-draft-storage";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { setActivityFlag } from "../../src/lib/purchases/activity-flags";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function PlainNoteScreen() {
  return (
    <ScreenErrorBoundary scope="plain-note">
      <PlainNoteInner />
    </ScreenErrorBoundary>
  );
}

function PlainNoteInner() {
  const router = useRouter();
  const { c, gutter } = useTheme();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const owner = useMobileSession().session?.user.id ?? null;

  useEffect(() => {
    setActivityFlag("composing", true);
    void readComposeDraft(owner, "plain_note").then((saved) => {
      if (saved) setBody(saved);
    });
    return () => setActivityFlag("composing", false);
  }, [owner]);

  useEffect(() => {
    const handle = setTimeout(() => {
      void writeComposeDraft(owner, "plain_note", body);
    }, 400);
    return () => clearTimeout(handle);
  }, [body, owner]);

  async function save() {
    const t = title.trim() || "Personal note";
    const b = body.trim();
    if (!b) {
      Alert.alert("Add a few words", "Your note stays on this device until you save something.");
      return;
    }
    setBusy(true);
    try {
      const row = await appendLocalReflection({
        title: t,
        short_summary: b,
        main_reminder: null,
        note_type: "plain",
        created_at: new Date().toISOString(),
      });
      await writeComposeDraft(owner, "plain_note", "");
      router.replace(`/notes/${row.id}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
      <HeaderBar title="Your words" onBack={() => router.back()} />
      <View style={{ flex: 1, paddingHorizontal: gutter, paddingTop: 12, gap: 16 }}>
        <Text variant="secondary">
          This stays on your phone. No AI runs unless you ask for it elsewhere.
        </Text>
        <NoteInput
          label="Title"
          value={title}
          onChangeText={setTitle}
          placeholder="Optional title"
          bare
          minHeight={44}
        />
        <NoteInput
          label="Note"
          value={body}
          onChangeText={setBody}
          placeholder="Write what you want to remember"
          bare
          minHeight={200}
        />
        <Button label={busy ? "Saving…" : "Save on this device"} onPress={() => void save()} disabled={busy} />
      </View>
    </SafeAreaView>
  );
}