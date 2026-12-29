import { useRouter } from "expo-router";
import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { Alert, Linking, Pressable, View } from "react-native";

import { Button } from "../../src/design-system/Button";
import { NoteInput } from "../../src/design-system/Fields";
import { Text } from "../../src/design-system/Text";
import { resolveBetaFeedbackInboxEmail } from "../../src/lib/purchases/expo-extra";
import { SettingsPage } from "../../src/screens/mihrab/SettingsPage";
import { useTheme } from "../../src/theme/ThemeProvider";

const CATEGORIES = [
  "Subscription / DeenNotes Plus",
  "Paywall timing or copy",
  "Prayer times or reminders",
  "Quran reading or listening",
  "Reflection compose / sync",
  "Something else",
] as const;

const FEEDBACK_INBOX_MISSING_HINT = "Feedback mail is not set up yet. Try again later.";
const MAIL_NEEDS_CONTACT = "Add your email address so we can reply.";

export default function BetaFeedbackScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const inbox = resolveBetaFeedbackInboxEmail();
  const [email, setEmail] = useState("");
  const [selected, setSelected] = useState<Set<(typeof CATEGORIES)[number]>>(new Set());
  const [notes, setNotes] = useState("");

  useLayoutEffect(() => {
    if (!__DEV__) router.replace("/settings");
  }, [router]);

  const toggle = useCallback((cat: (typeof CATEGORIES)[number]) => {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(cat)) n.delete(cat);
      else n.add(cat);
      return n;
    });
  }, []);

  const canSend = inbox.length > 0 && email.trim().includes("@");

  const bodyPreview = useMemo(() => {
    const lines: string[] = [];
    lines.push("DeenNotes feedback");
    lines.push("");
    lines.push(`Reply-to / contact: ${email.trim()}`);
    lines.push("");
    lines.push("Categories:");
    for (const cat of CATEGORIES) lines.push(`${selected.has(cat) ? "[x]" : "[ ]"} ${cat}`);
    lines.push("");
    lines.push("Notes:");
    lines.push(notes.trim() || "(none)");
    return lines.join("\n");
  }, [email, notes, selected]);

  if (!__DEV__) return null;

  function openComposer() {
    if (!canSend) {
      Alert.alert("Needs attention", inbox ? MAIL_NEEDS_CONTACT : FEEDBACK_INBOX_MISSING_HINT);
      return;
    }
    const subject = encodeURIComponent("DeenNotes beta feedback");
    const body = encodeURIComponent(bodyPreview);
    const addr = inbox.trim().split(",")[0] ?? inbox;
    const url = `mailto:${encodeURIComponent(addr)}?subject=${subject}&body=${body}`;
    if (url.length > 7500) {
      Alert.alert("Message too long", "Shorten your notes and try again.");
      return;
    }
    void Linking.openURL(url).catch(() => {
      Alert.alert("Mail not available", "Open your mail client and paste this summary.");
    });
  }

  return (
    <SettingsPage title="Beta feedback">
      <Text variant="secondary">
        This development screen stays hidden in production. Nothing is sent automatically.
      </Text>
      <NoteInput label="Reply email" value={email} onChangeText={setEmail} placeholder="you@domain.com" autoCapitalize="none" keyboardType="email-address" autoCorrect={false} />
      <Text variant="subheading">What surfaced?</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {CATEGORIES.map((cat) => {
          const on = selected.has(cat);
          return (
            <Pressable
              key={cat}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => toggle(cat)}
              style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1, borderColor: on ? c.fill : c.line, backgroundColor: on ? c.mint : "transparent", justifyContent: "center" }}
            >
              <Text variant="small" tone={on ? "emerald" : "ink"}>{cat}</Text>
            </Pressable>
          );
        })}
      </View>
      <NoteInput label="Optional notes" value={notes} onChangeText={setNotes} placeholder="Optional context" minHeight={112} />
      {!inbox ? <Text variant="secondary">{FEEDBACK_INBOX_MISSING_HINT}</Text> : null}
      <Button label="Open Mail with this summary" onPress={openComposer} disabled={!canSend} />
    </SettingsPage>
  );
}
