import { restoreDraft } from "@shared/device-library";
import { isLoaded } from "expo-font";
import { AyahTafsir } from "./AyahTafsir";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AYAH_NOTE_LIMIT, ayahNoteKey, canSaveAyahNote, encodeAyahNote, readAyahNote } from "@shared/ayah-note";
import type { VerseDto } from "../../api/types";
import { useMobileSession } from "../../hooks/useMobileSession";
import { border, cardBg, emerald, fontSerifHeading, ink, muted, stone } from "../../theme";

// Order writes across rapid typing, close, save and reopening the sheet.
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
};

export function AyahReflectionSheet(props: Props) {
  const auth = useMobileSession();
  const drafts = useRef(new Map<string, string>());
  const closeRef = useRef<(() => void) | null>(null);
  const owner = auth.session?.user.id ?? null;
  const storageKey = ayahNoteKey(owner, props.chapter, props.verse.verseNumber);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => auth.ready ? closeRef.current?.() : props.close()}>
      {auth.ready ? <Editor {...props} pendingDrafts={drafts.current} key={storageKey} storageKey={storageKey} guest={!owner} closeRef={closeRef} /> : (
        <View style={styles.backdrop}><Pressable style={styles.primary} onPress={props.close}><Text style={styles.white}>Close</Text></Pressable></View>
      )}
    </Modal>
  );
}

function Editor({ pendingDrafts, chapter, verse, close, compose, storageKey, guest, closeRef }: Props & {
  pendingDrafts: Map<string, string>; storageKey: string; guest: boolean; closeRef: { current: (() => void) | null };
}) {
  const draftKey = storageKey + ":draft";
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState("");
  const [original, setOriginal] = useState("");
  const [phase, setPhase] = useState<"loading" | "ready" | "failed" | "writing">("loading");
  const [broken, setBroken] = useState<{key:string; raw:string} | null>(null);
  function resetBroken() {
    if (!broken) return;
    const isDraft = broken.key === draftKey;
    Alert.alert(isDraft ? "Discard unreadable draft?" : "Reset unreadable note?",
      "Only this damaged item will be removed. This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => {
        if (!mounted.current) return;
        try {
          await enqueue(async () => {
            if (await AsyncStorage.getItem(broken.key) === broken.raw)
              await AsyncStorage.removeItem(broken.key);
          });
          if (mounted.current) retry(n => n + 1);
        } catch { Alert.alert("Couldn’t reset this item", "Please retry."); }
      } },
    ]);
  }
  const [attempt, retry] = useState(0);
  const [message, setMessage] = useState("");
  const busy = useRef(false);
  const mounted = useRef(false);
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [study, setStudy] = useState(false);
  const translation = verse.translations[0];

  useEffect(() => {
    mounted.current = true;
    let active = true;
    setPhase("loading");
    setBroken(null); setMessage("");
    void writes.then(() => Promise.all([AsyncStorage.getItem(storageKey), AsyncStorage.getItem(draftKey)])).then(([raw, saved]) => {
      if (!active) return;
      let body: string;
      try { body = readAyahNote(raw); }
      catch {
        if (raw !== null) setBroken({key:storageKey,raw});
        setPhase("failed"); return;
      }
      setOriginal(body);
      let recovered = pendingDrafts.get(storageKey);
      try { recovered ??= restoreDraft(saved, body); }
      catch {
        if (saved !== null) setBroken({key:draftKey, raw:saved});
        setMessage("Draft unreadable. Showing the saved note.");
      }
      setDraft(recovered ?? body);
      if (recovered !== undefined) setMessage("Unsaved draft restored");
      setPhase("ready");
    }).catch(() => { if (active) setPhase("failed"); });
    return () => { active = false; mounted.current = false; };
  }, [storageKey, draftKey, attempt, pendingDrafts]);

  function leave(action: () => void) {
    if (busy.current) return;
    if (original === draft && !pendingDrafts.has(storageKey)) return action();
    Alert.alert("Discard unsaved changes?", "Keep the draft on this device to finish later, or discard it.", [
      { text: "Keep writing", style: "cancel" },
      { text: "Keep draft", onPress: async () => {
        try {
          await enqueue(() => AsyncStorage.setItem(draftKey, JSON.stringify({ original, body: draft })));
          if (mounted.current) action();
        } catch { setMessage("Couldn’t keep draft. Please retry."); }
      } },
      { text: "Discard changes", style: "destructive", onPress: async () => {
        try {
          await enqueue(() => AsyncStorage.removeItem(draftKey));
          pendingDrafts.delete(storageKey);
          if (mounted.current) action();
        } catch { setMessage("Couldn’t discard draft. Please retry."); }
      } },
    ]);
  }

  useEffect(() => {
    closeRef.current = () => leave(close);
    return () => { closeRef.current = null; };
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
  return (
    <KeyboardAvoidingView style={[styles.backdrop, { paddingTop: insets.top + 8 }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => leave(close)} accessible={false} />
      <View style={[styles.sheet, { paddingBottom: Math.max(16, insets.bottom) }]} accessibilityViewIsModal>
        <View style={styles.row}>
          <Text style={styles.heading}>Ayah · {chapter}:{verse.verseNumber}</Text>
          <Pressable style={styles.link} accessibilityRole="button" onPress={() => leave(close)}><Text style={styles.action}>Close</Text></Pressable>
        </View>
        <View style={styles.tabs}>
          {["Reflect", "Tafsir"].map((label, index) => {
            const active = study === (index === 1);
            return <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: active }}
              style={[styles.tab, active && { backgroundColor: emerald }]} onPress={() => setStudy(index === 1)}>
              <Text style={active ? styles.white : styles.action}>{label}</Text>
            </Pressable>;
          })}
        </View>
        <ScrollView key={study ? "study" : "write"} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.content}>
          <Text style={[styles.arabic, isLoaded("AmiriQuran") && { fontFamily: "AmiriQuran" }]} accessibilityLanguage="ar">{verse.textUthmani}</Text>
          {translation?.text ? <Text style={styles.body}>{translation.text}</Text> : null}
          {translation?.resourceName ? <Text style={styles.hint}>{translation.resourceName}</Text> : null}
          {study ? <AyahTafsir selected={sourceId} select={setSourceId} verseKey={chapter + ":" + verse.verseNumber} /> : <>
          {broken && <Pressable accessibilityRole="button" style={styles.link} onPress={resetBroken}>
            <Text style={styles.action}>{broken.key === draftKey ? "Discard unreadable draft" : "Reset unreadable note"}</Text>
          </Pressable>}
          {phase === "loading" ? <Text style={styles.hint}>Opening note…</Text> : phase === "failed" ? (
            <Pressable style={styles.link} accessibilityRole="button" onPress={() => retry(n => n + 1)}><Text style={styles.action}>Couldn’t open this note. Tap to retry.</Text></Pressable>
          ) : (
            <>
              <Text style={styles.label}>My reflection</Text>
              <TextInput multiline editable={phase === "ready"} maxLength={AYAH_NOTE_LIMIT}
                accessibilityLabel="My reflection" value={draft} placeholder="What stood out to you?"
                placeholderTextColor={muted} style={styles.field} onChangeText={text => {
                  if (text === original) pendingDrafts.delete(storageKey);
                  else pendingDrafts.set(storageKey, text);
                  void enqueue(() => text === original ? AsyncStorage.removeItem(draftKey)
                    : AsyncStorage.setItem(draftKey, JSON.stringify({ original, body: text })))
                    .catch(() => { if (mounted.current) setMessage("Draft backup failed. Keep this sheet open."); });
                  setBroken(null); setDraft(text); setMessage("");
                }} />
              <Text style={styles.hint}>{guest ? "Anyone using guest mode on this device can read this note." : "Saved locally for this account. No sync or AI processing."}</Text>
              <Text style={styles.hint}>{draft.length} / {AYAH_NOTE_LIMIT}</Text>
              {message ? <Text accessibilityLiveRegion="polite" style={styles.label}>{message}</Text> : null}
              <Pressable accessibilityRole="button" disabled={!enabled} style={[styles.primary, !enabled && styles.disabled]} onPress={() => void persist(false)}>
                <Text style={styles.white}>{phase === "writing" ? "Updating…" : original ? "Save changes" : "Save on this device"}</Text>
              </Pressable>
              {original ? <Pressable accessibilityRole="button" disabled={phase !== "ready"} style={styles.link}
                onPress={() => Alert.alert("Delete this note?", "This removes the saved note and any edits for this ayah.", [
                  { text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => void persist(true) },
                ])}><Text style={{ color: "#9B362C" }}>Delete local note</Text></Pressable> : null}
            </>
          )}
          <Pressable accessibilityRole="button" style={styles.link} onPress={() => leave(compose)}>
            <Text style={styles.action}>Start a separate AI reflection</Text>
          </Pressable>
          </>}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.36)", justifyContent: "flex-end" },
  sheet: { maxHeight: "95%", flexShrink: 1, backgroundColor: cardBg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  tabs: { flexDirection: "row", backgroundColor: stone, borderRadius: 14, padding: 3 },
  tab: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  heading: { flexShrink: 1, fontFamily: fontSerifHeading, fontSize: 24, color: ink },
  content: { gap: 10, paddingVertical: 12 },
  arabic: { writingDirection: "rtl", textAlign: "right", fontSize: 28, lineHeight: 60, color: ink },
  body: { fontSize: 17, lineHeight: 25, color: ink },
  hint: { fontSize: 14, lineHeight: 20, color: muted },
  label: { fontSize: 16, fontWeight: "600", color: ink, marginTop: 6 },
  field: { borderWidth: 1, borderColor: border, borderRadius: 16, backgroundColor: stone, color: ink, minHeight: 128, maxHeight: 220, fontSize: 17, lineHeight: 24, padding: 14, textAlignVertical: "top" },
  primary: { alignItems: "center", justifyContent: "center", backgroundColor: emerald, minHeight: 50, borderRadius: 14, padding: 12 },
  disabled: { opacity: 0.55 },
  white: { color: "white", fontWeight: "700", fontSize: 16 },
  link: { minHeight: 44, justifyContent: "center", alignItems: "center" },
  action: { color: emerald, fontWeight: "600", fontSize: 16 },
});
