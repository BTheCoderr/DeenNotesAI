import { canCraft, createSubmissionGuard } from "@shared/reflection-submit";
import { useNavigation } from "expo-router/react-navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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
import { ErrorNote } from "../../src/design-system/Status";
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
import { readComposeDraft, writeComposeDraft } from "../../src/lib/compose-draft-storage";
import { setActivityFlag } from "../../src/lib/purchases/activity-flags";
import { captureAppIssue } from "../../src/lib/sentry/mobile";
import { supabase } from "../../src/lib/supabase";
import { useTheme } from "../../src/theme/ThemeProvider";

const IDS = new Set(NOTE_MODE_CONTRACTS.map((m) => m.id));

function ComposeModeScreen() {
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

  const [draft, setDraft] = useState(() => {
    if (id !== "quran_reflection") return "";
    const s = Number(seedSurahRaw);
    const a = Number(seedAyahRaw);
    if (!Number.isFinite(s) || s < 1 || !Number.isFinite(a) || a < 1) return "";
    return `Reflection — Surah ${Math.trunc(s)}, Ayah ${Math.trunc(a)}\n\n`;
  });
  const [budgetNote, setBudgetNote] = useState(false);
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
    if (!id) return;
    void readComposeDraft(session.session?.user.id ?? null, id).then((saved) => {
      if (saved) setDraft((current) => current || saved);
    });
  }, [id, session.session?.user.id]);

  useEffect(() => {
    if (!id) return;
    const handle = setTimeout(() => {
      void writeComposeDraft(session.session?.user.id ?? null, id, draft);
    }, 400);
    return () => clearTimeout(handle);
  }, [draft, id, session.session?.user.id]);

  useLayoutEffect(() => {
    navigation.setOptions({ title: meta?.label ?? "Compose", headerShown: false });
  }, [navigation, meta?.label]);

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
        setErr("That recording could not be found on this device. Record again first.");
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
      setErr("This capture mode is not wired to drafting yet.");
      return;
    }

    const token = session.accessToken;
    if (!supabase) {
      setErr(COPY_REFLECTION_SAVING_UNAVAILABLE);
      return;
    }
    if (!token) {
      setErr("Sign in on this device so your reflection saves to your account.");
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
      const { noteId } = await postGenerateNote(token, body);
      saved = true;
      setSavedId(noteId);
      if (id === "record_khutbah" && recordingIdResolved) {
        try {
          await linkKhutbahRecordingToReflection(recordingIdResolved, noteId, session.session?.user.id ?? null);
        } catch {
          setErr("Your reflection was saved, but the recording link could not be saved.");
        }
      }
      await writeComposeDraft(session.session?.user.id ?? null, id ?? "note", "");
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: deenNotesListQueryKey }),
        logFirstReflectionSavedOnce(),
      ]);
      router.replace(`/notes/${noteId}`);
    } catch (e) {
      if (saved) {
        setErr("Your reflection was saved. Open Reflect to find it.");
        return;
      }
      if (e instanceof GenerationError) {
        setErr(e.message);
        if (e.code === "AI_BUDGET" || e.code === "AI_BUSY" || e.code === "AI_UNAVAILABLE") {
          setBudgetNote(true);
          setErr("AI reflections are temporarily unavailable. Your draft is still here, and you can save a personal note.");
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
      setErr("We could not craft that reflection. Check connection and sign-in, then try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmitDraft =
    canCraft(draft, id === "record_khutbah", Boolean(khMeta));

  if (!session.ready) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center", alignItems: "center" }} edges={["bottom", "left", "right"]}>
        <ActivityIndicator size="large" color={c.fill} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["bottom", "left", "right"]}>
      <HeaderBar title={meta?.label ?? "Reflection"} onBack={() => router.back()} />
      <AiConsentSheet
        open={aiConsentOpen}
        onDecline={() => setAiConsentOpen(false)}
        onAccept={() => {
          setAiConsentOpen(false);
          void grantAiReflectionConsent().then(() => onSubmit(pendingCraftRetry.current));
        }}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={88}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 48, gap: 14 }}
          showsVerticalScrollIndicator={false}
        >
          {!valid ? (
            <Text variant="secondary">Unknown capture mode. Go back and pick again.</Text>
          ) : blocked ? (
            <>
              <Text variant="secondary">
                This way of capturing is not available yet. Nothing is wrong on your side.
              </Text>
              <Text variant="secondary">
                You can use Paste Notes, Quran Reflection, or Personal Reminder today from the new reflection sheet.
              </Text>
            </>
          ) : !supabase ? (
            <>
              <Text variant="secondary">{COPY_REFLECTION_SAVING_UNAVAILABLE}</Text>
              <Text variant="secondary">
                You can continue drafting reflections locally elsewhere in the app; saving to your account will work when
                this feature is enabled again for your build.
              </Text>
            </>
          ) : !session.accessToken ? (
            <>
              <Text variant="secondary">
                Sign in to craft and save reflections to your DeenNotes account — the same library as the web app.
              </Text>
              <Button label="Sign in" onPress={() => router.push("/login")} />
              <Text variant="small">{DEENNOTES_SAFETY_DISCLAIMER}</Text>
            </>
          ) : id === "record_khutbah" && !recordingIdResolved ? (
            <>
              <Text variant="secondary">
                Record on your phone, then write down what stood out. Only your written notes go to AI.
              </Text>
              <Button label="Open recorder" onPress={() => router.push("/recording/session")} />
              <Button kind="quiet" label="Browse saved recordings" onPress={() => router.push("/recordings")} />
            </>
          ) : id === "record_khutbah" && khLoading ? (
            <View style={{ gap: 12, alignItems: "center", paddingVertical: 24 }}>
              <ActivityIndicator size="large" color={c.fill} />
              <Text variant="subheading">Opening your recording…</Text>
            </View>
          ) : id === "record_khutbah" && recordingIdResolved && !khMeta ? (
            <>
              <Text variant="secondary">
                That recording file is missing (it may have been deleted from this device). Capture again or pick another
                recording from your library.
              </Text>
              <Button label="Record again" onPress={() => router.push("/recording/session")} />
              <Button kind="quiet" label="Open recordings" onPress={() => router.push("/recordings")} />
            </>
          ) : savedId && !submitting ? (
            <Button label="Open saved reflection" onPress={() => router.replace(`/notes/${savedId}`)} />
          ) : submitting ? (
            <View style={{ gap: 12, paddingVertical: 16 }}>
              <ActivityIndicator size="large" color={c.fill} />
              <Text variant="subheading">Crafting your reflection…</Text>
              <Text variant="small">Your written notes are being processed for your reflection.</Text>
              <Text variant="small">{DEENNOTES_SAFETY_DISCLAIMER}</Text>
            </View>
          ) : (
            <>
              <Text variant="secondary">
                {id === "record_khutbah"
                  ? "Replay the recording and write what stood out. Craft reflection sends your text to AI and saves the result to your account. The audio stays on this device."
                  : "Craft reflection sends your text to AI and saves the result to your account."}
              </Text>
              {id === "record_khutbah" && khMeta ? (
                <View style={{ gap: 8 }}>
                  <Text variant="small" tone="goldText">
                    Recorded during this khutbah
                  </Text>
                  <KhutbahPlayer
                    uri={khMeta.fileUri}
                    durationMillis={khMeta.durationMillis}
                    caption="No transcription yet — playback is stored only on this device."
                  />
                </View>
              ) : null}
              <NoteInput
                label="Reflection text"
                bare
                minHeight={200}
                placeholder={
                  id === "record_khutbah"
                    ? "What would you like to remember?"
                    : "Write what you captured or what struck your heart..."
                }
                value={draft}
                onChangeText={setDraft}
                editable={!submitting}
              />
              {err ? <ErrorNote>{err}</ErrorNote> : null}
              {budgetNote ? <Button kind="quiet" label="Save as a personal note" onPress={() => router.push("/compose/plain_note")} /> : null}
              <Button
                label="Craft reflection"
                onPress={() => void requestCraft(false)}
                disabled={submitting || !canSubmitDraft}
                busy={submitting}
              />
              {err ? (
                <Button
                  kind="quiet"
                  label="Try again"
                  disabled={!canSubmitDraft || submitting}
                  onPress={() => void requestCraft(true)}
                />
              ) : null}
              <Text variant="small">{DEENNOTES_SAFETY_DISCLAIMER}</Text>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default function ComposeModeScreenExported() {
  return (
    <ScreenErrorBoundary scope="compose-mode">
      <ComposeModeScreen />
    </ScreenErrorBoundary>
  );
}