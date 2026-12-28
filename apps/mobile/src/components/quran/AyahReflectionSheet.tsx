import { restoreDraft } from "@shared/device-library";
import { AYAH_NOTE_LIMIT, ayahNoteKey, canSaveAyahNote, encodeAyahNote, readAyahNote } from "@shared/ayah-note";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, View } from "react-native";

import type { VerseDto } from "../../api/types";
import { useMobileSession } from "../../hooks/useMobileSession";
import { Button } from "../../design-system/Button";
import { NoteInput, Segmented } from "../../design-system/Fields";
import { AyahQuote } from "../../design-system/Quran";
import { Sheet } from "../../design-system/Sheet";
import { ErrorNote } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { readableTranslationText } from "../../lib/quran/normalize-verses";
import { AyahTafsir } from "./AyahTafsir";

let writes = Promise.resolve();
function enqueue(task: () => Promise<void>) {
  const pending = writes.then(task);
  writes = pending.catch(() => {});
  return pending;
}

type Props = {
  chapter: number;
  verse: VerseDto;
  close: () => void;
  compose: () => void;
  initialStudy?: boolean;
};

export function AyahReflectionSheet(props: Props) {
  const auth = useMobileSession();
  const [drafts] = useState(() => new Map<string, string>());
  const closeRef = useRef<(() => void) | null>(null);
  const owner = auth.session?.user.id ?? null;
  const storageKey = ayahNoteKey(owner, props.chapter, props.verse.verseNumber);
  return (
    <>
      {auth.ready ? (
        <Editor
          {...props}
          pendingDrafts={drafts}
          key={`${storageKey}:${props.initialStudy ? "study" : "reflect"}`}
          storageKey={storageKey}
          guest={!owner}
          closeRef={closeRef}
        />
      ) : (
        <Sheet open title="Ayah" onClose={props.close}>
          <Button label="Close" onPress={props.close} />
        </Sheet>
      )}
    </>
  );
}

function Editor({
  pendingDrafts,
  chapter,
  verse,
  close,
  compose,
  storageKey,
  guest,
  closeRef,
  initialStudy = false,
}: Props & {
  pendingDrafts: Map<string, string>;
  storageKey: string;
  guest: boolean;
  closeRef: { current: (() => void) | null };
}) {
  const draftKey = storageKey + ":draft";
  const [draft, setDraft] = useState("");
  const [original, setOriginal] = useState("");
  const [phase, setPhase] = useState<"loading" | "ready" | "failed" | "writing">("loading");
  const [broken, setBroken] = useState<{ key: string; raw: string } | null>(null);
  const [attempt, retry] = useState(0);
  const [message, setMessage] = useState("");
  const loadId = `${storageKey}:${attempt}`;
  const [seenLoad, setSeenLoad] = useState(loadId);
  const busy = useRef(false);
  const mounted = useRef(false);
  if (seenLoad !== loadId) {
    setSeenLoad(loadId);
    setPhase("loading");
    setBroken(null);
    setMessage("");
  }
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [study, setStudy] = useState(initialStudy);
  const translation = verse.translations[0];

  const ayahContent = {
    arabic: verse.textUthmani,
    translation: readableTranslationText(translation?.text),
    source: translation?.resourceName ?? "",
    verseKey: `${chapter}:${verse.verseNumber}`,
  };

  function resetBroken() {
    if (!broken) return;
    const isDraft = broken.key === draftKey;
    Alert.alert(
      isDraft ? "Discard unreadable draft?" : "Reset unreadable note?",
      "Only this damaged item will be removed. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            if (!mounted.current) return;
            try {
              await enqueue(async () => {
                if ((await AsyncStorage.getItem(broken.key)) === broken.raw) {
                  await AsyncStorage.removeItem(broken.key);
                }
              });
              if (mounted.current) retry((n) => n + 1);
            } catch {
              Alert.alert("Couldn’t reset this item", "Please retry.");
            }
          },
        },
      ],
    );
  }

  useEffect(() => {
    mounted.current = true;
    let active = true;
    void writes
      .then(() => Promise.all([AsyncStorage.getItem(storageKey), AsyncStorage.getItem(draftKey)]))
      .then(([raw, saved]) => {
        if (!active) return;
        let body: string;
        try {
          body = readAyahNote(raw);
        } catch {
          if (raw !== null) setBroken({ key: storageKey, raw });
          setPhase("failed");
          return;
        }
        setOriginal(body);
        let recovered = pendingDrafts.get(storageKey);
        try {
          recovered ??= restoreDraft(saved, body);
        } catch {
          if (saved !== null) setBroken({ key: draftKey, raw: saved });
          setMessage("Draft unreadable. Showing the saved note.");
        }
        setDraft(recovered ?? body);
        if (recovered !== undefined) setMessage("Unsaved draft restored");
        setPhase("ready");
      })
      .catch(() => {
        if (active) setPhase("failed");
      });
    return () => {
      active = false;
      mounted.current = false;
    };
  }, [storageKey, draftKey, attempt, pendingDrafts]);

  function leave(action: () => void) {
    if (busy.current) return;
    if (original === draft && !pendingDrafts.has(storageKey)) return action();
    Alert.alert("Discard unsaved changes?", "Keep the draft on this device to finish later, or discard it.", [
      { text: "Keep writing", style: "cancel" },
      {
        text: "Keep draft",
        onPress: async () => {
          try {
            await enqueue(() => AsyncStorage.setItem(draftKey, JSON.stringify({ original, body: draft })));
            if (mounted.current) action();
          } catch {
            setMessage("Couldn’t keep draft. Please retry.");
          }
        },
      },
      {
        text: "Discard changes",
        style: "destructive",
        onPress: async () => {
          try {
            await enqueue(() => AsyncStorage.removeItem(draftKey));
            pendingDrafts.delete(storageKey);
            if (mounted.current) action();
          } catch {
            setMessage("Couldn’t discard draft. Please retry.");
          }
        },
      },
    ]);
  }

  useEffect(() => {
    closeRef.current = () => leave(close);
    return () => {
      closeRef.current = null;
    };
  });

  async function persist(remove: boolean) {
    if (!mounted.current || busy.current || phase !== "ready") return;
    if (!remove && !canSaveAyahNote(original, draft)) return;
    busy.current = true;
    setPhase("writing");
    setMessage("");
    try {
      await enqueue(async () => {
        if (remove) await AsyncStorage.multiRemove([storageKey, draftKey]);
        else {
          await AsyncStorage.setItem(storageKey, encodeAyahNote(draft));
          await AsyncStorage.removeItem(draftKey);
        }
      });
      pendingDrafts.delete(storageKey);
      if (!mounted.current) return;
      const next = remove ? "" : draft;
      setOriginal(next);
      setDraft(next);
      setMessage(remove ? "Note deleted" : "Saved on this device");
    } catch {
      if (mounted.current) setMessage("Could not update the note. Try again.");
    } finally {
      busy.current = false;
      if (mounted.current) setPhase("ready");
    }
  }

  const enabled = phase === "ready" && canSaveAyahNote(original, draft);
  const sheetTitle = `Ayah · ${chapter}:${verse.verseNumber}`;

  return (
    <Sheet
      open
      title={sheetTitle}
      onClose={() => leave(close)}
      canClose={() => !busy.current && phase !== "writing"}
    >
      <Segmented
        label="Reflect or tafsir"
        value={study ? "tafsir" : "reflect"}
        onChange={(id) => setStudy(id === "tafsir")}
        options={[
          { id: "reflect", label: "Reflect" },
          { id: "tafsir", label: "Tafsir" },
        ]}
      />

      <AyahQuote ayah={ayahContent} />

      {study ? (
        <AyahTafsir selected={sourceId} select={setSourceId} verseKey={`${chapter}:${verse.verseNumber}`} />
      ) : (
        <View style={{ gap: 10 }}>
          {broken ? (
            <Pressable accessibilityRole="button" onPress={resetBroken} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text tone="emerald" style={{ fontWeight: "600" }}>
                {broken.key === draftKey ? "Discard unreadable draft" : "Reset unreadable note"}
              </Text>
            </Pressable>
          ) : null}
          {phase === "loading" ? (
            <Text variant="secondary">Opening note…</Text>
          ) : phase === "failed" ? (
            <Button label="Couldn’t open this note — retry" kind="quiet" onPress={() => retry((n) => n + 1)} />
          ) : (
            <>
              <Text variant="subheading">My reflection</Text>
              <NoteInput
                label="My reflection"
                placeholder="What stood out to you?"
                editable={phase === "ready"}
                maxLength={AYAH_NOTE_LIMIT}
                value={draft}
                onChangeText={(text) => {
                  if (text === original) pendingDrafts.delete(storageKey);
                  else pendingDrafts.set(storageKey, text);
                  void enqueue(() =>
                    text === original
                      ? AsyncStorage.removeItem(draftKey)
                      : AsyncStorage.setItem(draftKey, JSON.stringify({ original, body: text })),
                  ).catch(() => {
                    if (mounted.current) setMessage("Draft backup failed. Keep this sheet open.");
                  });
                  setBroken(null);
                  setDraft(text);
                  setMessage("");
                }}
              />
              <Text variant="secondary">
                {guest
                  ? "Anyone using guest mode on this device can read this note."
                  : "Saved locally for this account. No sync or AI processing."}
              </Text>
              <Text variant="small">
                {draft.length} / {AYAH_NOTE_LIMIT}
              </Text>
              {message ? (
                <Text variant="secondary" accessibilityLiveRegion="polite">
                  {message}
                </Text>
              ) : null}
              <Button
                label={phase === "writing" ? "Updating…" : original ? "Save changes" : "Save on this device"}
                disabled={!enabled}
                busy={phase === "writing"}
                onPress={() => void persist(false)}
              />
              {original ? (
                <Button
                  kind="destructive"
                  label="Delete local note"
                  disabled={phase !== "ready"}
                  onPress={() =>
                    Alert.alert("Delete this note?", "This removes the saved note and any edits for this ayah.", [
                      { text: "Cancel", style: "cancel" },
                      { text: "Delete", style: "destructive", onPress: () => void persist(true) },
                    ])
                  }
                />
              ) : null}
            </>
          )}
          <Button kind="text" label="Start a separate AI reflection" onPress={() => leave(compose)} />
        </View>
      )}
      {phase === "failed" ? <ErrorNote>We could not read this note from storage.</ErrorNote> : null}
    </Sheet>
  );
}