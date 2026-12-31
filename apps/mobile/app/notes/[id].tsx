import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { DeenNoteRow } from "../../src/api/hooks/useDeenNotes";
import { useDeenNote } from "../../src/api/hooks/useDeenNotes";
import { NoteOrganizer } from "../../src/components/library/OrganizeNote";
import { ShareSheet } from "../../src/components/share/ShareSheet";
import { KhutbahPlayer } from "../../src/components/KhutbahPlayer";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import type { KhutbahRecordingMeta } from "../../src/contracts/khutbah-recording";
import { labelForNoteType } from "../../src/contracts/note-types";
import { Button } from "../../src/design-system/Button";
import { HeaderBar } from "../../src/design-system/Chrome";
import { Ornament, StateMessage } from "../../src/design-system/Status";
import { Section } from "../../src/design-system/Row";
import { Text } from "../../src/design-system/Text";
import { FREE_AI_REFLECTION_LIMIT } from "../../src/contracts/premium";
import { usePremium } from "../../src/hooks/usePremium";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { versesFromRefs } from "../../src/lib/library/verse-links";
import { formatQuranRefs, useStringLines } from "../../src/lib/note-display";
import { findRecordingForReflection } from "../../src/lib/khutbah-recordings-storage";
import { OwnNoteScreen } from "../../src/screens/mihrab/OwnNoteScreen";
import { showToast } from "../../src/lib/toast";
import { supabase } from "../../src/lib/supabase";
import { useTheme } from "../../src/theme/ThemeProvider";

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function plainTextFromNote(note: DeenNoteRow): string {
  const lines: string[] = [];
  lines.push(note.title);
  const sum = (note.summary ?? note.short_summary ?? "").trim();
  if (sum) {
    lines.push("");
    lines.push(sum);
  }
  const rm = (note.main_reminder ?? "").trim();
  if (rm) {
    lines.push("");
    lines.push("Main reminder");
    lines.push(rm);
  }
  const appendSection = (title: string, items: string[]) => {
    if (!items.length) return;
    lines.push("");
    lines.push(title);
    for (const li of items) lines.push(`• ${li}`);
  };
  appendSection("Key reminders", stringLines(note.key_reminders));
  appendSection("Action steps", stringLines(note.action_steps));
  appendSection("Duas", stringLines(note.dua_prompts));
  appendSection("Reflection questions", stringLines(note.reflection_questions));
  const q = formatQuranRefs(note.quran_refs);
  if (q.length) {
    lines.push("");
    lines.push("Quran references");
    for (const li of q) lines.push(`• ${li}`);
  }
  return lines.join("\n");
}

function stringLines(value: unknown): string[] {
  if (value == null) return [];
  if (typeof value === "string" && value.trim()) return [value.trim()];
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const x of value) {
    if (typeof x === "string" && x.trim()) out.push(x.trim());
  }
  return out;
}

function DetailSection({ title, lines }: { title: string; lines: string[] }) {
  if (!lines.length) return null;
  return (
    <Section title={title} top={20}>
      {lines.map((line, i) => (
        <Text key={`${title}:${i}:${line}`} variant="note">
          • {line}
        </Text>
      ))}
    </Section>
  );
}

function NoteDetailScreen() {
  const { isPremium, isHydrated, purchasesAvailable, openPaywall } = usePremium();
  const freeUsed = Number(useLocalSearchParams<{ freeUsed?: string }>().freeUsed) || 0;
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const auth = useMobileSession();
  const { c, gutter } = useTheme();
  const nid = Array.isArray(id) ? id[0] : id;

  const attachKey = `${nid ?? ""}:${auth.ready ? "1" : "0"}:${auth.session?.user.id ?? ""}`;
  const [khState, setKhState] = useState<{ key: string; row: KhutbahRecordingMeta | null }>({ key: "", row: null });
  const khAttach = nid && auth.ready && khState.key === attachKey ? khState.row : null;
  useEffect(() => {
    if (!nid || !auth.ready) return;
    let alive = true;
    void findRecordingForReflection(nid, auth.session?.user.id ?? null)
      .then(row => { if (alive) setKhState({ key: attachKey, row }); })
      .catch(() => { if (alive) setKhState({ key: attachKey, row: null }); });
    return () => { alive = false; };
  }, [nid, auth.ready, auth.session?.user.id, attachKey]);

  const hasSignedIn = Boolean(auth.ready && supabase && auth.accessToken);
  const [sharing, setSharing] = useState(false);
  const noteQuery = useDeenNote(nid, hasSignedIn);

  const note = noteQuery.data;
  const cloudFailed = hasSignedIn && noteQuery.isError;

  const keyReminders = useStringLines(note?.key_reminders);
  const actionSteps = useStringLines(note?.action_steps);
  const duas = useStringLines(note?.dua_prompts);
  const questions = useStringLines(note?.reflection_questions);
  const quranLines = useMemo(() => (note ? formatQuranRefs(note.quran_refs) : []), [note]);

  async function onCopy() {
    if (!note) return;
    await Clipboard.setStringAsync(plainTextFromNote(note));
    showToast("Copied");
  }

  if (!auth.ready) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center", alignItems: "center" }} edges={["bottom", "left", "right"]}>
        <ActivityIndicator size="large" color={c.fill} />
      </SafeAreaView>
    );
  }

  if (hasSignedIn && noteQuery.isPending) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
        <HeaderBar title="Reflection" onBack={() => router.back()} />
        <StateMessage title="Opening your reflection…" />
      </SafeAreaView>
    );
  }

  if (note) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
        <HeaderBar title={note.title.slice(0, 48)} onBack={() => router.back()} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 120, gap: 10 }} showsVerticalScrollIndicator={false}>
          <Text variant="small" tone="goldText">
            {note.note_type ? labelForNoteType(note.note_type) : "Reflection"}
          </Text>
          <Text variant="small">{formatDate(note.created_at)}</Text>

          {khAttach ? (
            <View style={{ gap: 8, marginTop: 8 }}>
              <Text variant="small" tone="goldText">
                Recorded during this khutbah
              </Text>
              <KhutbahPlayer uri={khAttach.fileUri} durationMillis={khAttach.durationMillis} />
            </View>
          ) : null}

          <Ornament />
          <Text variant="heading">{note.title}</Text>

          {(note.summary ?? note.short_summary)?.trim() ? (
            <Text variant="note">{note.summary ?? note.short_summary}</Text>
          ) : null}

          {note.main_reminder?.trim() ? (
            <Section title="Main reminder" top={16}>
              <Text variant="note">{note.main_reminder}</Text>
            </Section>
          ) : null}

          <DetailSection title="Key reminders" lines={keyReminders} />
          <DetailSection title="Action steps" lines={actionSteps} />
          <DetailSection title="Duas" lines={duas} />
          <DetailSection title="Reflection questions" lines={questions} />
          <DetailSection title="Quran references" lines={quranLines.filter((line) => !versesFromRefs(note.quran_refs).some((key) => key === line))} />
          <NoteOrganizer target={{ id: note.id, heading: note.title, verses: versesFromRefs(note.quran_refs) }} owner={auth.session?.user.id ?? null} />

          {(note.share_card_text ?? "").trim() ? (
            <Section title="Share card" top={20}>
              <Text variant="quoteOwn">{note.share_card_text}</Text>
            </Section>
          ) : null}

          <Button kind="quiet" icon="share" label="Share" onPress={() => setSharing(true)} style={{ marginTop: 24 }} />
          <Button kind="text" label="Copy the text" onPress={() => void onCopy()} />

          {freeUsed && purchasesAvailable && isHydrated && !isPremium ? (
            <Section title="Your free AI reflections" top={20}>
              <Text variant="secondary">
                {`You have used ${Math.min(freeUsed, FREE_AI_REFLECTION_LIMIT)} of ${FREE_AI_REFLECTION_LIMIT}. Writing your own notes is always free.`}
              </Text>
              <Button kind="text" label="See what Plus adds" onPress={() => openPaywall("general")} />
            </Section>
          ) : null}

          {note.disclaimer ? <Text variant="small">{note.disclaimer}</Text> : null}
        </ScrollView>
        {sharing ? (
          <ShareSheet
            title="Share this reflection"
            words={(note.main_reminder ?? note.short_summary ?? note.summary ?? note.title ?? "").trim()}
            fullText={plainTextFromNote(note)}
            onClose={() => setSharing(false)}
          />
        ) : null}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
      <HeaderBar title="Reflection" onBack={() => router.back()} />
      <View style={{ paddingHorizontal: gutter }}>
        {cloudFailed ? (
          <StateMessage title="This reflection did not load" body="Nothing was lost. Check your connection and try again." action="Try again" onAction={() => void noteQuery.refetch()} />
        ) : hasSignedIn ? (
          <StateMessage title="This reflection is not here" body="It may have been deleted, or it belongs to another account." />
        ) : (
          <StateMessage title="Sign in to open this" body="This reflection is kept in your account." action="Sign in" onAction={() => router.push("/login")} />
        )}
      </View>
    </SafeAreaView>
  );
}

function NoteRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const auth = useMobileSession();
  const nid = Array.isArray(id) ? id[0] : id;
  const owner = auth.session?.user.id ?? null;
  if (nid && /^(local_|ayah-)/.test(nid)) return auth.ready ? <OwnNoteScreen key={`${owner ?? "guest"}:${nid}`} id={nid} owner={owner} /> : null;
  return <NoteDetailScreen />;
}

export default function NoteDetailScreenExported() {
  return (
    <ScreenErrorBoundary scope="note-detail">
      <NoteRoute />
    </ScreenErrorBoundary>
  );
}