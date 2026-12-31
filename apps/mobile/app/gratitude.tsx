import { AYAH_NOTE_LIMIT } from "@shared/ayah-note";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { ScreenErrorBoundary } from "../src/components/ScreenErrorBoundary";
import { Button } from "../src/design-system/Button";
import { NoteInput } from "../src/design-system/Fields";
import { Row, Section } from "../src/design-system/Row";
import { ErrorNote } from "../src/design-system/Status";
import { Text } from "../src/design-system/Text";
import { useAutosave } from "../src/hooks/useAutosave";
import { useMobileSession } from "../src/hooks/useMobileSession";
import { readComposeDraft, writeComposeDraft } from "../src/lib/compose-draft-storage";
import { GRATITUDE_DRAFT, GRATITUDE_PROMPTS, keepGratitude, listGratitude, nextPrompt, promptIndex, readGratitudeDraft } from "../src/lib/gratitude/journal";
import { journeyHref } from "../src/lib/journeys/registry";
import { dayLabel } from "../src/lib/notes/day-label";
import { showToast } from "../src/lib/toast";
import { PushedPage } from "../src/screens/mihrab/PushedPage";
import { haptic } from "../src/theme/haptics";

const short = (words: string) => (words.length > 90 ? `${words.slice(0, 90).trim()}…` : words);

/** Open every day of the year, with or without an account. The April journey is a separate thing with its own pages. */
function Journal({ owner }: { owner: string | null }) {
  const router = useRouter();
  const [prompt, setPrompt] = useState(() => promptIndex(Date.now()));
  const [words, setWords] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listGratitude>>>([]);
  const [all, setAll] = useState(false);
  const draft = useAutosave((raw) => writeComposeDraft(owner, GRATITUDE_DRAFT, raw), 350);
  const { theme, question } = GRATITUDE_PROMPTS[prompt];

  useEffect(() => {
    let alive = true;
    void readComposeDraft(owner, GRATITUDE_DRAFT).then((raw) => {
      if (!alive) return;
      const saved = readGratitudeDraft(raw);
      if (saved) {
        setPrompt(saved.prompt);
        setWords(saved.words);
      }
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [owner]);

  // Looks again when coming back from a note that was edited or deleted.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void listGratitude(owner).then((next) => alive && setRows(next));
      return () => {
        alive = false;
      };
    }, [owner]),
  );

  function change(next: { prompt: number; words: string }) {
    setPrompt(next.prompt);
    setWords(next.words);
    setFailed(false);
    draft.change(next.words.trim() ? JSON.stringify(next) : "");
  }

  async function keep() {
    setBusy(true);
    setFailed(false);
    try {
      await keepGratitude(owner, { theme, question }, words);
      draft.cancel();
      await writeComposeDraft(owner, GRATITUDE_DRAFT, "").catch(() => {});
      setWords("");
      setPrompt(nextPrompt(prompt));
      haptic("success");
      showToast("Kept on this phone");
      setRows(await listGratitude(owner));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const shown = all ? rows : rows.slice(0, 7);
  return (
    <>
      <Text variant="secondary" style={{ marginBottom: 18 }}>One small question, whenever you like. A line is enough, and there are no days to keep up with.</Text>
      <Text variant="heading" accessibilityRole="header" style={{ marginBottom: 12 }}>{question}</Text>
      <NoteInput label={`Your answer. ${question}`} placeholder="Write it the way you would say it" editable={ready && !busy} maxLength={AYAH_NOTE_LIMIT} value={words} onChangeText={(text) => change({ prompt, words: text })} />
      <Text variant="small" style={{ marginTop: 8 }}>Stays on this phone</Text>
      {failed || draft.state === "failed" ? <ErrorNote>That did not save. Your words are still here, so you can try again.</ErrorNote> : null}
      <Button label="Keep this" disabled={!ready || !words.trim()} busy={busy} onPress={() => void keep()} style={{ marginTop: 16 }} />
      <Button kind="text" label="Another question" disabled={!ready || busy} onPress={() => change({ prompt: nextPrompt(prompt), words })} />
      {rows.length ? (
        <Section title="What you kept" top={24}>
          {shown.map((row, index) => (
            <Row key={row.id} first={index === 0} title={short(row.words)} sub={dayLabel(row.at)} onPress={() => router.push(`/notes/${row.id}`)} />
          ))}
          {shown.length < rows.length ? <Button kind="text" label="Show earlier ones" onPress={() => setAll(true)} /> : null}
        </Section>
      ) : null}
      <Section top={24}>
        <Row first title="30 Days of Gratitude" sub="A separate guided journey, in April" onPress={() => router.push(journeyHref("30-days-of-gratitude"))} />
      </Section>
    </>
  );
}

export default function GratitudeScreen() {
  const auth = useMobileSession();
  const owner = auth.session?.user.id ?? null;
  return (
    <ScreenErrorBoundary scope="gratitude">
      <PushedPage title="Gratitude journal" fallback="/(tabs)/reflect">{auth.ready ? <Journal key={owner ?? "guest"} owner={owner} /> : null}</PushedPage>
    </ScreenErrorBoundary>
  );
}
