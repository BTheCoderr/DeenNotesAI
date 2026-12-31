import { AYAH_NOTE_LIMIT } from "@shared/ayah-note";
import { useNavigation } from "expo-router/react-navigation";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, IconButton } from "../../design-system/Button";
import { ShareSheet } from "../../components/share/ShareSheet";
import { useLibraryMeta } from "../../hooks/useLibrary";
import { NoteOrganizer } from "../../components/library/OrganizeNote";
import { HeaderBar } from "../../design-system/Chrome";
import { NoteInput } from "../../design-system/Fields";
import { AyahQuote } from "../../design-system/Quran";
import { ErrorNote, Skeleton, StateMessage } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { useAutosave } from "../../hooks/useAutosave";
import { useAyah } from "../../hooks/useAyah";
import { removeWithArrangement } from "../../lib/library/meta-storage";
import { safeBack } from "../../lib/navigation/safe-back";
import { deleteAyahNote, getAyahNote, saveAyahNote } from "../../lib/notes/ayah-notes";
import { dayLabel } from "../../lib/notes/day-label";
import { ayahReference } from "../../lib/quran/surah-names";
import { appendLocalReflection, localNoteText, readReflectionLibrary, removeLocalReflection, updateLocalReflectionText } from "../../lib/reflection-library";
import { showToast } from "../../lib/toast";
import { useTheme } from "../../theme/ThemeProvider";

type Loaded = { title: string; body: string; at: number; /** Written beside a journey reflection. */ takeaway?: string };
type Source = {
  load: () => Promise<Loaded | null>;
  save: (text: string) => Promise<void>;
  remove: () => Promise<() => Promise<void>>;
};

/** A note the person wrote themselves, on an ayah or on its own. It opens ready to edit and needs no account. */
export function OwnNoteScreen({ id, owner }: { id: string; owner: string | null }) {
  const at = /^ayah-(\d{1,3})-(\d{1,3})$/.exec(id);
  return at ? <AyahNote chapter={Number(at[1])} verse={Number(at[2])} owner={owner} /> : <PlainNote id={id} owner={owner} />;
}

function AyahNote({ chapter, verse, owner }: { chapter: number; verse: number; owner: string | null }) {
  const router = useRouter();
  const ayah = useAyah(chapter, verse);
  const reference = ayahReference(chapter, verse);
  const load = useCallback(async () => {
    const row = await getAyahNote(owner, chapter, verse);
    return row ? { title: reference, body: row.body, at: row.updatedAt } : null;
  }, [chapter, owner, reference, verse]);
  const save = useCallback((text: string) => saveAyahNote(owner, chapter, verse, text), [chapter, owner, verse]);
  const remove = useCallback(() => removeWithArrangement(owner, `ayah-${chapter}-${verse}`, () => deleteAyahNote(owner, chapter, verse)), [chapter, owner, verse]);
  return (
    <Editor
      source={{ load, save, remove }}
      verse={`${chapter}:${verse}`}
      limit={AYAH_NOTE_LIMIT}
      above={
        ayah.content ? (
          <AyahQuote ayah={ayah.content} />
        ) : ayah.missing ? (
          <Text variant="secondary" center style={{ paddingBottom: 18 }}>
            The ayah’s text is not saved on this phone. It returns when you are online.
          </Text>
        ) : (
          <View style={{ alignItems: "center", gap: 12, paddingBottom: 18 }}>
            <Skeleton height={40} width="75%" />
            <Skeleton height={16} width="55%" />
          </View>
        )
      }
      below={
        <>
          <NoteOrganizer target={{ id: `ayah-${chapter}-${verse}`, heading: reference, verses: [`${chapter}:${verse}`] }} owner={owner} />
          <Button kind="quiet" label="Write another reflection on this ayah" onPress={() => router.push(`/compose/plain_note?verse=${chapter}:${verse}`)} style={{ marginTop: 18 }} />
        </>
      }
    />
  );
}

function PlainNote({ id, owner }: { id: string; owner: string | null }) {
  const load = useCallback(async () => {
    const row = (await readReflectionLibrary(owner)).find((item) => item.id === id);
    if (!row) return null;
    return { title: row.title && row.title !== "Personal note" ? row.title : "Note", body: localNoteText(row), at: Date.parse(row.created_at), takeaway: row.main_reminder?.trim() ? row.short_summary?.trim() || undefined : undefined };
  }, [id, owner]);
  const save = useCallback((text: string) => updateLocalReflectionText(id, text, owner), [id, owner]);
  const remove = useCallback(
    () =>
      removeWithArrangement(owner, id, async () => {
        const row = (await readReflectionLibrary(owner)).find((item) => item.id === id);
        await removeLocalReflection(id, owner);
        return async () => {
          if (row) await appendLocalReflection(row, owner);
        };
      }),
    [id, owner],
  );
  const verse = useLibraryMeta(owner)?.items[id]?.verses?.[0];
  return <Editor source={{ load, save, remove }} verse={verse} below={<NoteOrganizer target={{ id, heading: "Your note" }} owner={owner} />} />;
}

function Editor({ source, verse, above, below, limit }: { source: Source; /** Put on the card when this note is shared. */ verse?: string; above?: React.ReactNode; below?: React.ReactNode; limit?: number }) {
  const { load, save, remove } = source;
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const [note, setNote] = useState<Loaded | null | undefined>(undefined);
  const [text, setText] = useState("");
  const [broken, setBroken] = useState(false);
  const [sharing, setSharing] = useState(false);
  const autosave = useAutosave(save);
  const back = () => safeBack(router, navigation, "/(tabs)/reflect");

  useEffect(() => {
    let alive = true;
    load()
      .then((row) => {
        if (!alive) return;
        setNote(row);
        setText(row?.body ?? "");
      })
      .catch(() => {
        if (alive) setBroken(true);
      });
    return () => {
      alive = false;
    };
  }, [load]);

  async function onDelete() {
    autosave.cancel();
    try {
      const undo = await remove();
      showToast("Note deleted", () => void undo().catch(() => showToast("The note could not be put back.")));
      back();
    } catch {
      showToast("The note was not deleted. Please try again.");
    }
  }

  const blank = !text.trim();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <HeaderBar title={note?.title ?? "Note"} onBack={back} right={note ? <IconButton icon="bin" iconSize={22} label="Delete note" onPress={() => void onDelete()} /> : undefined} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: insets.bottom + 40 }}>
          {broken ? (
            <StateMessage title="This note could not be read" body="Nothing was changed. Close the app, open it again and try once more." />
          ) : note === undefined ? (
            <Skeleton height={120} />
          ) : note === null ? (
            <StateMessage title="This note is not on this phone" body="It may have been deleted, or kept under another account." action="Back to Reflections" onAction={back} />
          ) : (
            <>
              {above}
              <NoteInput
                bare
                label="Your note"
                minHeight={260}
                scrollEnabled={false}
                maxLength={limit}
                value={text}
                onChangeText={(next) => {
                  setText(next);
                  // An emptied note is never written over the last words. Deleting is the bin's job.
                  if (next.trim()) autosave.change(next);
                  else autosave.cancel();
                }}
                onBlur={() => void autosave.flush()}
              />
              <Text variant="small" accessibilityLiveRegion="polite" style={{ marginTop: 8 }}>
                {blank ? "Your last words are kept until you write something new." : autosave.state === "saving" ? "Saving…" : autosave.state === "saved" ? "Saved on this phone" : `${dayLabel(note.at)}. Edits save as you type.`}
              </Text>
              {autosave.state === "failed" ? <ErrorNote>That did not save. Your words are still here. Keep typing or go back to try again.</ErrorNote> : null}
              {note.takeaway ? (
                <View style={{ marginTop: 18 }}>
                  <Text variant="rowTitle">One thing to take with you</Text>
                  <Text variant="note" style={{ marginTop: 4 }}>{note.takeaway}</Text>
                </View>
              ) : null}
              {below}
              <Button kind="text" label="Share a card" disabled={blank} onPress={() => setSharing(true)} style={{ marginTop: 10 }} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      {sharing ? <ShareSheet title="Share a card" verse={verse} words={text} wordsLabel={note?.title === "Friday takeaway" ? "Friday takeaway" : "My reflection"} onClose={() => setSharing(false)} /> : null}
    </View>
  );
}
