import { restoreDraft, staleDraft } from "@shared/device-library";
import { AYAH_NOTE_LIMIT, ayahNoteKey, canSaveAyahNote, encodeAyahNote, readAyahNote } from "@shared/ayah-note";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { useRouter } from "expo-router";

import type { VerseDto } from "../../api/types";
import { useMobileSession } from "../../hooks/useMobileSession";
import { Button } from "../../design-system/Button";
import { NoteInput, Segmented } from "../../design-system/Fields";
import { Mark } from "../../design-system/Mark";
import { AyahQuote } from "../../design-system/Quran";
import { Sheet } from "../../design-system/Sheet";
import { ErrorNote } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { ayahContent } from "../../hooks/useAyah";
import { ayahReference } from "../../lib/quran/surah-names";
import { markTodayRhythm } from "../../lib/today-rhythm-storage";
import { showToast } from "../../lib/toast";
import { haptic } from "../../theme/haptics";
import { AyahTafsir } from "./AyahTafsir";
import { AyahThoughts } from "./AyahThoughts";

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
  /** Already on this surah's page, so "Return to the ayah" only closes the sheet. */
  onReader?: boolean;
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
        <Sheet open title={ayahReference(props.chapter, props.verse.verseNumber)} onClose={props.close}>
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
  onReader = false,
}: Props & {
  pendingDrafts: Map<string, string>;
  storageKey: string;
  guest: boolean;
  closeRef: { current: (() => void) | null };
}) {
  const draftKey = storageKey + ":draft";
  // Unfinished words written against an earlier version of this thought. Offered, never dropped or merged unasked.
  const olderKey = draftKey + ":older";
  const [older, setOlder] = useState("");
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
  const [kept, setKept] = useState(false);
  const router = useRouter();
  const reference = ayahReference(chapter, verse.verseNumber);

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
      .then(() => Promise.all([AsyncStorage.getItem(storageKey), AsyncStorage.getItem(draftKey), AsyncStorage.getItem(olderKey)]))
      .then(([raw, saved, earlier]) => {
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
        const stale = staleDraft(saved, body);
        if (stale) {
          earlier = earlier ? `${earlier}\n\n${stale}` : stale;
          const keep = earlier;
          void enqueue(async () => {
            await AsyncStorage.setItem(olderKey, keep);
            if ((await AsyncStorage.getItem(draftKey)) === saved) await AsyncStorage.removeItem(draftKey);
          }).catch(() => {});
        }
        setOlder(earlier ?? "");
        setDraft(recovered ?? body);
        setPhase("ready");
      })
      .catch(() => {
        if (active) setPhase("failed");
      });
    return () => {
      active = false;
      mounted.current = false;
    };
  }, [storageKey, draftKey, olderKey, attempt, pendingDrafts]);

  function write(text: string) {
    if (text === original) pendingDrafts.delete(storageKey);
    else pendingDrafts.set(storageKey, text);
    void enqueue(() =>
      text === original ? AsyncStorage.removeItem(draftKey) : AsyncStorage.setItem(draftKey, JSON.stringify({ original, body: text })),
    ).catch(() => {
      if (mounted.current) setMessage("The draft did not save. Keep this open until it does.");
    });
    setBroken(null);
    setDraft(text);
    setMessage("");
  }

  /** Every keystroke is already kept as a draft, so leaving never costs the words. */
  function leave(action: () => void) {
    if (busy.current) return;
    if (kept || original === draft) return action();
    void enqueue(() =>
      draft.trim() ? AsyncStorage.setItem(draftKey, JSON.stringify({ original, body: draft })) : AsyncStorage.removeItem(draftKey),
    )
      .then(() => {
        pendingDrafts.delete(storageKey);
        if (mounted.current) action();
      })
      .catch(() => {
        if (!mounted.current) return;
        setMessage("The draft did not save. Your words are still here, so you can try again.");
        // The phone may be full. Nobody should be held on this page because of it.
        Alert.alert("The draft did not save", "Your phone could not keep these words. You can stay and copy them, or leave without them.", [
          { text: "Stay", style: "cancel" },
          { text: "Leave without them", style: "destructive", onPress: action },
        ]);
      });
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
        if (remove) await AsyncStorage.multiRemove([storageKey, draftKey, olderKey]);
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
      if (remove) {
        showToast("Thought deleted");
        close();
      } else {
        void markTodayRhythm("reflection");
        haptic("success");
        setKept(true);
      }
    } catch {
      if (mounted.current) setMessage("That did not save. Your words are still here, so you can try again.");
    } finally {
      busy.current = false;
      if (mounted.current) setPhase("ready");
    }
  }

  const enabled = phase === "ready" && canSaveAyahNote(original, draft);
  const failedSave = message.startsWith("That did not save");

  if (kept) {
    return (
      <Sheet open title="Your thought is kept" onClose={close}>
        <View style={{ alignItems: "center", paddingTop: 4, paddingBottom: 12 }}>
          <Mark height={112} />
        </View>
        <Text variant="secondary" center>
          A ribbon now marks {reference} in the reader.
        </Text>
        <Text variant="quoteOwn" center style={{ paddingTop: 18, paddingBottom: 22 }}>
          {original}
        </Text>
        <Button label="Return to the ayah" onPress={onReader ? close : () => {
          close();
          router.push(`/quran/${chapter}?ayahStart=${verse.verseNumber}&mode=continueReading`);
        }} />
      </Sheet>
    );
  }

  return (
    <Sheet
      open
      title={reference}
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
      <View style={{ height: 14 }} />
      <AyahQuote ayah={ayahContent(chapter, verse)} />

      {study ? (
        <>
          <AyahTafsir selected={sourceId} select={setSourceId} verseKey={`${chapter}:${verse.verseNumber}`} />
          <Button kind="quiet" label="Write what you take from it" onPress={() => setStudy(false)} style={{ marginTop: 20 }} />
        </>
      ) : (
        <View>
          {broken ? (
            <Pressable accessibilityRole="button" onPress={resetBroken} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text tone="emerald" style={{ fontWeight: "600" }}>
                {broken.key === draftKey ? "Discard unreadable draft" : "Reset unreadable note"}
              </Text>
            </Pressable>
          ) : null}
          {phase === "loading" ? (
            <Text variant="secondary">Opening your thought…</Text>
          ) : phase === "failed" ? (
            <>
              <ErrorNote>This thought could not be opened. Nothing was changed.</ErrorNote>
              <Button label="Try again" kind="quiet" onPress={() => retry((n) => n + 1)} style={{ marginTop: 12 }} />
            </>
          ) : (
            <>
              <Text variant="note" style={{ marginBottom: 8 }}>
                What stayed with you?
              </Text>
              <NoteInput
                label="What stayed with you?"
                placeholder="Write it the way you would say it"
                editable={phase === "ready"}
                maxLength={AYAH_NOTE_LIMIT}
                value={draft}
                onChangeText={write}
              />
              <Text variant="small" accessibilityLiveRegion="polite" style={{ marginTop: 8, marginHorizontal: 2 }}>
                {draft.length > AYAH_NOTE_LIMIT - 500
                  ? `${AYAH_NOTE_LIMIT - draft.length} characters left`
                  : draft !== original && draft.trim()
                    ? "Draft kept on this phone"
                    : guest
                      ? "Stays on this phone"
                      : "Stays on this phone, in this account"}
              </Text>
              {message ? <ErrorNote>{message}</ErrorNote> : null}
              {older ? (
                <Button
                  kind="text"
                  label="Add your earlier unfinished words"
                  disabled={phase !== "ready"}
                  onPress={() => {
                    const joined = draft.trim() ? `${draft}\n\n${older}` : older;
                    if (joined.length > AYAH_NOTE_LIMIT) return setMessage("Together these are too long for one thought. Shorten this one first.");
                    write(joined);
                    setOlder("");
                    void enqueue(() => AsyncStorage.removeItem(olderKey)).catch(() => {});
                  }}
                />
              ) : null}
              <Button
                label={failedSave ? "Try again" : "Keep this thought"}
                disabled={!enabled}
                busy={phase === "writing"}
                onPress={() => void persist(false)}
                style={{ marginTop: 14 }}
              />
              {original ? (
                <Button
                  kind="destructive"
                  label="Delete this thought"
                  disabled={phase !== "ready"}
                  onPress={() =>
                    Alert.alert("Delete this thought?", "This removes the saved thought and any edits for this ayah.", [
                      { text: "Cancel", style: "cancel" },
                      { text: "Delete", style: "destructive", onPress: () => void persist(true) },
                    ])
                  }
                />
              ) : null}
            </>
          )}
          <AyahThoughts
            chapter={chapter}
            verse={verse.verseNumber}
            saved={Boolean(original)}
            go={(href) =>
              leave(() => {
                close();
                router.push(href);
              })
            }
          />
          <Button kind="text" label="Shape a reflection with AI" onPress={() => leave(compose)} />
        </View>
      )}
    </Sheet>
  );
}
