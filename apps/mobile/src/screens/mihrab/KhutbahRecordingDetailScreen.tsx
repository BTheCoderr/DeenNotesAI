import { MARKER_NOTE_LIMIT } from "@shared/khutbah-session";
import { useNavigation, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KhutbahPlayer, type KhutbahPlayerHandle } from "../../components/KhutbahPlayer";
import { ShareSheet } from "../../components/share/ShareSheet";
import { NoteOrganizer } from "../../components/library/OrganizeNote";
import type { KhutbahRecordingMeta } from "../../contracts/khutbah-recording";
import { Button, IconButton } from "../../design-system/Button";
import { HeaderBar } from "../../design-system/Chrome";
import { NoteInput, Segmented } from "../../design-system/Fields";
import { MarkerRow } from "../../design-system/Khutbah";
import { ErrorNote, Skeleton, StateMessage } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { useAutosave } from "../../hooks/useAutosave";
import { formatDurationShort } from "../../lib/khutbah-compose";
import { deleteKhutbahRecording, getKhutbahRecording, RECORDING_NOTE_LIMIT, saveRecordingDetails } from "../../lib/khutbah-recordings-storage";
import { forgetArrangement } from "../../lib/library/meta-storage";
import { safeBack } from "../../lib/navigation/safe-back";
import { dayLabel } from "../../lib/notes/day-label";
import { showToast } from "../../lib/toast";
import { haptic } from "../../theme/haptics";
import { useTheme } from "../../theme/ThemeProvider";
import { font } from "../../theme/tokens";

type Props = { id: string; owner: string | null };

export function KhutbahRecordingDetailScreen({ id, owner }: Props) {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { c, gutter } = useTheme();
  const [meta, setMeta] = useState<KhutbahRecordingMeta | null | undefined>(undefined);
  const back = () => safeBack(router, navigation, "/recordings");

  useEffect(() => {
    let alive = true;
    getKhutbahRecording(id, owner)
      .then((row) => {
        if (alive) setMeta(row);
      })
      .catch(() => {
        if (alive) setMeta(null);
      });
    return () => {
      alive = false;
    };
  }, [id, owner]);

  function confirmDelete() {
    Alert.alert("Delete this recording?", "The audio, its markers and its notes are removed from this phone. They cannot be brought back.", [
      { text: "Keep recording", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          void deleteKhutbahRecording(id, owner)
            .then(async () => {
              await forgetArrangement(owner, id).catch(() => {});
              showToast("Recording deleted");
              back();
            })
            .catch(() => showToast("The recording was not deleted. Please try again.")),
      },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <HeaderBar title="Recording" onBack={back} right={meta ? <IconButton icon="bin" iconSize={22} label="Delete recording" onPress={confirmDelete} /> : undefined} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 40 }}>
          {meta ? (
            <Playback meta={meta} owner={owner} />
          ) : meta === null ? (
            <StateMessage title="This recording is not on this phone" body="It may have been deleted, or kept under another account." action="Back to Khutbah Studio" onAction={back} />
          ) : (
            <View style={{ gap: 16, paddingTop: 8 }}>
              <Skeleton height={36} width="70%" />
              <Skeleton height={120} />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Playback({ meta, owner }: { meta: KhutbahRecordingMeta; owner: string | null }) {
  const router = useRouter();
  const { c, compact } = useTheme();
  const [title, setTitle] = useState(meta.title ?? "");
  const [note, setNote] = useState(meta.note ?? "");
  const [markers, setMarkers] = useState(meta.markersMs ?? []);
  const [names, setNames] = useState<Record<string, string>>(meta.markerNotes ?? {});
  const [sharing, setSharing] = useState(false);
  const [segment, setSegment] = useState<"markers" | "notes">("markers");
  const latest = useRef({ markers, names });
  const player = useRef<KhutbahPlayerHandle>(null);

  const saveTitle = useAutosave(useCallback(async (text) => void (await saveRecordingDetails(meta.id, { title: text }, owner)), [meta.id, owner]));
  const saveNote = useAutosave(useCallback(async (text) => void (await saveRecordingDetails(meta.id, { note: text }, owner)), [meta.id, owner]));
  const saveMarkers = useAutosave(useCallback(async () => void (await saveRecordingDetails(meta.id, { markersMs: latest.current.markers, markerNotes: latest.current.names }, owner)), [meta.id, owner]));

  function updateMarkers(nextMarkers: number[], nextNames: Record<string, string>) {
    latest.current = { markers: nextMarkers, names: nextNames };
    setMarkers(nextMarkers);
    setNames(nextNames);
    saveMarkers.change("");
  }

  function mark(positionMs: number) {
    const at = Math.floor(positionMs / 1000) * 1000;
    setSegment("markers");
    if (at >= meta.durationMillis || markers.includes(at)) return;
    haptic("mark");
    updateMarkers(
      [...markers, at].sort((a, b) => a - b),
      names,
    );
    showToast(`Marked ${formatDurationShort(at)}`);
  }

  function removeMarker(at: number) {
    const before = { markers, names };
    const nextNames = { ...names };
    delete nextNames[at];
    updateMarkers(
      markers.filter((ms) => ms !== at),
      nextNames,
    );
    showToast("Marker removed", () => updateMarkers(before.markers, before.names));
  }

  const failed = [saveTitle, saveNote, saveMarkers].some((row) => row.state === "failed");
  const size = compact ? 32 : 36;

  return (
    <>
      <TextInput
        accessibilityLabel="Recording title"
        accessibilityHint="Double tap to rename"
        value={title}
        onChangeText={(text) => {
          const next = text.replace(/\n/g, " ");
          setTitle(next);
          saveTitle.change(next);
        }}
        onBlur={() => void saveTitle.flush()}
        placeholder="Untitled recording"
        placeholderTextColor={c.muted}
        selectionColor={c.emerald}
        maxLength={120}
        multiline
        scrollEnabled={false}
        submitBehavior="blurAndSubmit"
        returnKeyType="done"
        maxFontSizeMultiplier={1.3}
        style={{ fontFamily: font.displayMedium, fontSize: size, lineHeight: size + 5, letterSpacing: -0.43, color: c.emerald, padding: 0 }}
      />
      <Text variant="secondary" style={{ marginTop: 6 }}>
        {dayLabel(meta.createdAt)}
      </Text>
      <KhutbahPlayer ref={player} uri={meta.fileUri} durationMillis={meta.durationMillis} onMark={mark} />
      <Segmented
        label="Markers or notes"
        value={segment}
        onChange={setSegment}
        options={[
          { id: "markers", label: "Markers" },
          { id: "notes", label: "Notes" },
        ]}
      />
      <View style={{ paddingTop: 12 }}>
        {segment === "markers" ? (
          markers.length ? (
            markers.map((ms, index) => (
              <MarkerRow
                key={ms}
                first={index === 0}
                time={formatDurationShort(ms)}
                name={names[ms] ?? ""}
                maxLength={MARKER_NOTE_LIMIT}
                onName={(text) => updateMarkers(markers, { ...names, [ms]: text })}
                onPlay={() => player.current?.playFrom(ms)}
                onRemove={() => removeMarker(ms)}
              />
            ))
          ) : (
            <Text variant="secondary" style={{ paddingVertical: 14 }}>
              No markers. Use the flag while you listen.
            </Text>
          )
        ) : (
          <>
            <NoteInput
              label="Notes on this recording"
              placeholder="What do you want to act on?"
              minHeight={200}
              scrollEnabled={false}
              maxLength={RECORDING_NOTE_LIMIT}
              value={note}
              onChangeText={(text) => {
                setNote(text);
                saveNote.change(text);
              }}
              onBlur={() => void saveNote.flush()}
            />
            <Text variant="small" style={{ marginTop: 8 }}>
              Saved as you type, on this phone
            </Text>
            {note.trim() ? <Button kind="text" icon="share" label="Share a takeaway" onPress={() => setSharing(true)} style={{ marginTop: 6 }} /> : null}
          </>
        )}
      </View>
      <NoteOrganizer target={{ id: meta.id, heading: title.trim() || "Untitled recording" }} owner={owner} />
      {failed ? <ErrorNote>The last change did not save. Your words are still here. Edit once more to try again.</ErrorNote> : null}
      {meta.linkedReflectionId ? (
        <Button kind="quiet" label="Open the reflection you made" onPress={() => router.push(`/notes/${meta.linkedReflectionId}`)} style={{ marginTop: 24 }} />
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/compose/record_khutbah?recordingId=${encodeURIComponent(meta.id)}`)}
          style={{ minHeight: 44, justifyContent: "center", alignItems: "center", marginTop: 20 }}
        >
          <Text tone="emerald" style={{ fontWeight: "500" }}>
            Shape your notes with AI
          </Text>
        </Pressable>
      )}
      {sharing ? <ShareSheet title="Share a takeaway" words={note} wordsLabel={new Date(meta.createdAt).getDay() === 5 ? "Friday takeaway" : "My takeaway"} onClose={() => setSharing(false)} /> : null}
    </>
  );
}
