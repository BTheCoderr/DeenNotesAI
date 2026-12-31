import { canCraft, createSubmissionGuard } from "@shared/reflection-submit";
import { useNavigation } from "expo-router/react-navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GenerationError, postGenerateNote, type GenerateNoteBody } from "../../src/api/generateNote";
import { deenNotesListQueryKey } from "../../src/api/hooks/useDeenNotes";
import { KhutbahPlayer } from "../../src/components/KhutbahPlayer";
import { AiConsentSheet } from "../../src/components/mihrab/AiConsentSheet";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import type { KhutbahRecordingMeta } from "../../src/contracts/khutbah-recording";
import { NOTE_MODE_CONTRACTS } from "../../src/contracts/note-modes";
import type { NoteModeId } from "../../src/contracts/note-modes";
import { DEENNOTES_SAFETY_DISCLAIMER } from "../../src/contracts/safety-copy";
import { COPY_REFLECTION_SAVING_UNAVAILABLE } from "../../src/contracts/review-user-copy";
import { Button } from "../../src/design-system/Button";
import { HeaderBar } from "../../src/design-system/Chrome";
import { NoteInput } from "../../src/design-system/Fields";
import { ErrorNote, StateMessage } from "../../src/design-system/Status";
import { Text } from "../../src/design-system/Text";
import { logFirstReflectionSavedOnce } from "../../src/lib/analytics/first-reflection-once";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { usePremium } from "../../src/hooks/usePremium";
import {
  getKhutbahRecording,
  linkKhutbahRecordingToReflection,
} from "../../src/lib/khutbah-recordings-storage";
import { generateNotePayloadForMode } from "../../src/lib/note-mode-submit";
import { grantAiReflectionConsent, hasAiReflectionConsent } from "../../src/lib/ai-consent";
import { useAutosave } from "../../src/hooks/useAutosave";
import { readComposeDraft, writeComposeDraft } from "../../src/lib/compose-draft-storage";
import { safeBack } from "../../src/lib/navigation/safe-back";
import { setActivityFlag } from "../../src/lib/purchases/activity-flags";
import { checkedVerseKey } from "@shared/chapter-verse-counts";
import { ayahReference } from "../../src/lib/quran/surah-names";
import { captureAppIssue } from "../../src/lib/sentry/mobile";
import { supabase } from "../../src/lib/supabase";
import { useTheme } from "../../src/theme/ThemeProvider";

const IDS = new Set(NOTE_MODE_CONTRACTS.map((m) => m.id));

/** The words as they were on screen, for someone who signs in part way through writing. */
type Words = { text: string; from: string | null };
function holdWords() {
  let held: Words = { text: "", from: null };
  return { get: () => held, set: (next: Words) => { held = next; } };
}

function ComposeModeScreen({ owner, words }: { owner: string | null; words: ReturnType<typeof holdWords> }) {
  const params = useLocalSearchParams<{
    mode?: string | string[];
    recordingId?: string | string[];
    surah?: string | string[];
    ayah?: string | string[];
  }>();
  const router = useRouter();
  const navigation = useNavigation();
  const qc = useQueryClient();
  const session = useMobileSession();
  const { openPaywall, purchasesAvailable } = usePremium();
  const { c, gutter } = useTheme();
  const insets = useSafeAreaInsets();

  const rawMode = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const recordingParamRaw = Array.isArray(params.recordingId)
    ? params.recordingId[0]
    : params.recordingId;
  const recordingIdResolved =
    typeof recordingParamRaw === "string" && recordingParamRaw.trim()
      ? recordingParamRaw.trim()
      : null;

  const seedSurahRaw = Array.isArray(params.surah) ? params.surah[0] : params.surah;
  const seedAyahRaw = Array.isArray(params.ayah) ? params.ayah[0] : params.ayah;

  const raw = rawMode;
  const valid = raw && IDS.has(raw as NoteModeId);
  const id = valid ? (raw as NoteModeId) : null;
  const meta = id ? NOTE_MODE_CONTRACTS.find((m) => m.id === id) : undefined;
  const blocked = Boolean(meta?.comingSoon);

  const verse = id === "quran_reflection" ? checkedVerseKey(Number(seedSurahRaw), Number(seedAyahRaw)) : null;
  const [seed] = useState(() => (verse ? `${ayahReference(Number(seedSurahRaw), Number(seedAyahRaw))}\n\n` : ""));
  // Someone who was writing as a guest and signed in keeps the words. A change from one account to another starts empty.
  const [carried] = useState(() => (owner && words.get().from === null ? words.get().text : ""));
  const [draft, setDraft] = useState(carried || seed);
  // Each ayah and each recording has its own draft, so opening another never shows or replaces it.
  const draftKey = verse ? `${id}_${verse.replace(":", "_")}` : recordingIdResolved ? `${id}_${recordingIdResolved}` : id;
  const typed = useRef(Boolean(carried));
  const autosave = useAutosave(async (text) => {
    if (draftKey) await writeComposeDraft(owner, draftKey, text === seed ? "" : text);
  }, 400);
  function write(text: string) {
    typed.current = true;
    words.set({ text, from: owner });
    setDraft(text);
    autosave.change(text);
  }
  const submitOnce = useRef(createSubmissionGuard()).current;
  const [savedId, setSavedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const khNeeded = id === "record_khutbah" && Boolean(recordingIdResolved);
  const khKey = `${id ?? ""}:${recordingIdResolved ?? ""}:${session.ready ? "1" : "0"}:${session.session?.user.id ?? ""}`;
  const [khState, setKhState] = useState<{ key: string; meta: KhutbahRecordingMeta | null }>({ key: "", meta: null });
  const khMeta = khNeeded && session.ready && khState.key === khKey ? khState.meta : null;
  const khLoading = khNeeded && (!session.ready || khState.key !== khKey);
  const [aiConsentOpen, setAiConsentOpen] = useState(false);
  const pendingCraftRetry = useRef(false);

  useEffect(() => {
    if (!khNeeded || !recordingIdResolved || !session.ready) return;
    let cancelled = false;
    void getKhutbahRecording(recordingIdResolved, session.session?.user.id ?? null).then((m) => {
      if (cancelled) return;
      setKhState({ key: khKey, meta: m });
    }).catch(() => { if (!cancelled) setKhState({ key: khKey, meta: null }); });
    return () => {
      cancelled = true;
    };
  }, [khNeeded, khKey, recordingIdResolved, session.ready, session.session?.user.id]);

  useEffect(() => {
    setActivityFlag("composing", true);
    return () => setActivityFlag("composing", false);
  }, []);

  useEffect(() => {
    if (!draftKey) return;
    let alive = true;
    void readComposeDraft(owner, draftKey).then((saved) => {
      if (!alive || !saved || typed.current) return;
      words.set({ text: saved, from: owner });
      setDraft(saved);
    });
    return () => {
      alive = false;
    };
  }, [draftKey, owner, words]);

  // Words carried over from before signing in are kept under the account from here on.
  useEffect(() => {
    if (!carried || !draftKey) return;
    words.set({ text: carried, from: owner });
    void writeComposeDraft(owner, draftKey, carried).then(() => writeComposeDraft(null, draftKey, "")).catch(() => {});
  }, [carried, draftKey, owner, words]);

  function onSubmit(retryAttempt: boolean) {
    return submitOnce(async () => {
      if (!canSubmitDraft) return;
      await submitReflection(retryAttempt);
    });
  }

  async function requestCraft(retryAttempt: boolean) {
    if (!(await hasAiReflectionConsent())) {
      pendingCraftRetry.current = retryAttempt;
      setAiConsentOpen(true);
      return;
    }
    void onSubmit(retryAttempt);
  }

  async function submitReflection(retryAttempt: boolean) {
    if (!retryAttempt) setErr(null);
    if (!id || !meta || blocked) return;

    let body: GenerateNoteBody | null = null;
    if (id === "record_khutbah") {
      if (!recordingIdResolved || !khMeta) {
        setErr("That recording is not on this phone.");
        return;
      }
      body = generateNotePayloadForMode(
        id,
        draft.trim(),
      );
    } else {
      body = generateNotePayloadForMode(id, draft.trim());
    }

    if (!body) {
      setErr("This page is not available yet.");
      return;
    }

    const token = session.accessToken;
    if (!supabase) {
      setErr(COPY_REFLECTION_SAVING_UNAVAILABLE);
      return;
    }
    if (!token) {
      setErr("Sign in so the reflection can be saved to your account.");
      return;
    }
    setSubmitting(true);
    let saved = false;
    try {
      const current = await supabase.auth.getSession();
      if (current.error || current.data.session?.user.id !== session.session?.user.id) {
        setErr("Your account changed. Reopen this screen before sending.");
        return;
      }
      const { noteId, freeUsed } = await postGenerateNote(token, body);
      saved = true;
      setSavedId(noteId);
      if (id === "record_khutbah" && recordingIdResolved) {
        try {
          await linkKhutbahRecordingToReflection(recordingIdResolved, noteId, session.session?.user.id ?? null);
        } catch {
          setErr("Your reflection was saved, but the recording link could not be saved.");
        }
      }
      autosave.cancel();
      words.set({ text: "", from: owner });
      // The reflection is saved. A draft that cannot be cleared must not look like a failure.
      if (draftKey) await writeComposeDraft(owner, draftKey, "").catch(() => {});
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: deenNotesListQueryKey }),
        logFirstReflectionSavedOnce(),
      ]);
      router.replace(freeUsed ? `/notes/${noteId}?freeUsed=${freeUsed}` : `/notes/${noteId}`);
    } catch (e) {
      if (saved) {
        setErr("Your reflection was saved. Open Reflect to find it.");
        return;
      }
      if (e instanceof GenerationError) {
        setErr(e.message);
        if (e.code === "AI_BUDGET" || e.code === "AI_BUSY" || e.code === "AI_UNAVAILABLE") {
          setErr("AI is resting for now. Your words are still here, and you can keep them as a note.");
          return;
        }
        if (e.code === "AI_QUOTA" && purchasesAvailable) openPaywall("compose_ai_quota");
        return;
      }
      captureAppIssue(
        "reflection_generate",
        e,
        id ? { noteType: id, hasRecording: Boolean(recordingIdResolved) } : undefined,
      );
      setErr("That did not go through. Your words are still here. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmitDraft =
    canCraft(draft, id === "record_khutbah", Boolean(khMeta));

  if (!session.ready) {
    return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  }

  const isKhutbah = id === "record_khutbah";
  const writing = valid && !blocked && Boolean(supabase) && Boolean(session.accessToken) && !savedId && !submitting && (!isKhutbah || Boolean(khMeta));

  /** The free way out of this page: same words, kept on the phone, nothing sent. */
  async function keepAsNote() {
    if (draft.trim() && !(await readComposeDraft(owner, "plain_note"))) await writeComposeDraft(owner, "plain_note", draft).catch(() => {});
    router.push("/compose/plain_note");
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <HeaderBar title={isKhutbah ? "Khutbah notes" : "Shape with AI"} onBack={() => safeBack(router, navigation, "/(tabs)/reflect")} />
      <AiConsentSheet
        open={aiConsentOpen}
        onDecline={() => setAiConsentOpen(false)}
        onAccept={() => {
          setAiConsentOpen(false);
          void grantAiReflectionConsent().then(() => onSubmit(pendingCraftRetry.current));
        }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 16, gap: 14 }}
          showsVerticalScrollIndicator={false}
        >
          {!valid || blocked ? (
            <StateMessage title="This page is not available" body="You can still write a note. It stays on this phone." action="Write a note" onAction={() => router.replace("/compose/plain_note")} />
          ) : !supabase ? (
            <StateMessage title="AI is not available right now" body="Your words are still here. You can keep them as a note on this phone." action="Keep as a note" onAction={() => void keepAsNote()} />
          ) : !session.accessToken ? (
            <>
              {draft.trim() ? <Text variant="note">{draft.trim()}</Text> : null}
              <Text variant="secondary">
                AI reflections are saved to an account, so this part needs one. It is free and includes five AI reflections. Your words stay here while you set it up. Notes never need an account.
              </Text>
              <Button label="Create a free account" onPress={() => router.push("/login?mode=create")} />
              <Button kind="quiet" label="Sign in" onPress={() => router.push("/login")} />
              <Button kind="text" label="Keep as a note instead" onPress={() => void keepAsNote()} />
            </>
          ) : isKhutbah && khLoading ? (
            <ActivityIndicator color={c.fill} accessibilityLabel="Opening your recording" style={{ paddingVertical: 40 }} />
          ) : isKhutbah && !khMeta ? (
            <StateMessage title="That recording is not on this phone" body="Choose another from your recordings, then write what stayed with you." action="Open recordings" onAction={() => router.replace("/recordings")} />
          ) : savedId && !submitting ? (
            <>
              {err ? <Text variant="secondary">{err}</Text> : null}
              <Button label="Open your reflection" onPress={() => router.replace(`/notes/${savedId}`)} />
            </>
          ) : submitting ? (
            <View accessibilityLiveRegion="polite" style={{ gap: 14, alignItems: "center", paddingVertical: 48 }}>
              <ActivityIndicator color={c.fill} />
              <Text variant="heading" center>Working on it</Text>
              <Text variant="secondary" center>Your own words are kept.</Text>
            </View>
          ) : (
            <>
              {isKhutbah && khMeta ? <KhutbahPlayer uri={khMeta.fileUri} durationMillis={khMeta.durationMillis} /> : null}
              <NoteInput
                label="Your words"
                minHeight={200}
                scrollEnabled={false}
                placeholder={isKhutbah ? "What would you like to remember?" : "What stayed with you?"}
                value={draft}
                onChangeText={write}
              />
              <Text variant="small" style={{ marginHorizontal: 2 }}>
                {isKhutbah ? "Only what you write here goes to AI. The recording stays on this phone." : "What you write here goes to AI when you ask. The result is saved to your account."}
              </Text>
              {err ? <ErrorNote>{err}</ErrorNote> : null}
              <Text variant="small" style={{ marginHorizontal: 2 }}>{DEENNOTES_SAFETY_DISCLAIMER}</Text>
            </>
          )}
        </ScrollView>
        {writing ? (
          <View style={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 14) }}>
            <Button label={err ? "Try again" : "Shape this"} disabled={!canSubmitDraft} onPress={() => void requestCraft(Boolean(err))} />
            <Button kind="text" label="Keep as a note instead" onPress={() => void keepAsNote()} />
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

/** Starts again when the account changes, so one person's words are never read, shown or sent under another. */
function ComposeRoute() {
  const auth = useMobileSession();
  const { c } = useTheme();
  const [words] = useState(holdWords);
  if (!auth.ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  const owner = auth.session?.user.id ?? null;
  return <ComposeModeScreen key={owner ?? "guest"} owner={owner} words={words} />;
}

export default function ComposeModeScreenExported() {
  return (
    <ScreenErrorBoundary scope="compose-mode">
      <ComposeRoute />
    </ScreenErrorBoundary>
  );
}