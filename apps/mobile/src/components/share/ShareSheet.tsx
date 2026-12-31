import { type ComponentRef, useEffect, useRef, useState } from "react";
import { Share, View } from "react-native";

import { Button } from "../../design-system/Button";
import { NoteInput, Segmented } from "../../design-system/Fields";
import { ShareCard } from "../../design-system/Quran";
import { Row } from "../../design-system/Row";
import { Sheet } from "../../design-system/Sheet";
import { ErrorNote, Skeleton } from "../../design-system/Status";
import { ArabicText, Text } from "../../design-system/Text";
import { logProductEvent } from "../../lib/analytics/mobile-product-events";
import { splitVerse, verseLabel } from "../../lib/library/verse-links";
import { fetchShareAyah } from "../../lib/share/fetch-ayah";
import { canSharePicture, sharePicture } from "../../lib/share/picture";
import { CARD_WORDS_LIMIT, shareText, wordsForCard, type ShareAyah, type ShareFact } from "../../lib/share/share-text";

type Props = {
  onClose: () => void;
  title: string;
  /** "18:10". Looked up fresh, so the Arabic, translation and source on the card are the checked ones. */
  verse?: string;
  /** Something the app knows, with where it comes from. */
  fact?: ShareFact;
  /** The person's own writing. Left out until they turn it on. */
  words?: string;
  /** Names their words on the card, so nobody can take them for the Quran. */
  wordsLabel?: string;
  /** A longer version for text, when the card shows only part. */
  fullText?: string;
};

/** Shows the card or the text exactly as it will leave the phone. Nothing is shared until the button is pressed. */
export function ShareSheet({ onClose, title, verse, fact, words, wordsLabel = "My reflection", fullText }: Props) {
  const card = useRef<ComponentRef<typeof View>>(null);
  const [ayah, setAyah] = useState<ShareAyah | null>(null);
  const [missing, setMissing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [include, setInclude] = useState(false);
  const [edited, setEdited] = useState<string | null>(null);
  const [as, setAs] = useState<"picture" | "text">(canSharePicture ? "picture" : "text");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!verse) return;
    let alive = true;
    const at = splitVerse(verse);
    fetchShareAyah(at.chapter, at.verse).then(
      (row) => alive && setAyah(row),
      () => alive && setMissing(true),
    );
    return () => {
      alive = false;
    };
  }, [attempt, verse]);

  const own = words?.trim();
  /** Their changes for this one share. They are never written back to the note. */
  const base = edited ?? (as === "text" ? fullText?.trim() || own : own) ?? "";
  const mine = as === "picture" ? wordsForCard(base) : base;
  const text = shareText({ ayah: ayah ?? undefined, fact, words: mine, wordsLabel, include });
  const ready = Boolean(verse ? ayah : fact || (include && mine.trim()));

  async function share() {
    setBusy(true);
    setFailed(false);
    try {
      const sent = as === "picture" ? await sharePicture(card) : (await Share.share({ message: text })).action === Share.sharedAction;
      // Closing the phone's share menu without choosing anything is not a share.
      if (sent) logProductEvent("share_completed");
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open title={title} onClose={onClose} canClose={() => !busy}>
      {canSharePicture ? (
        <View style={{ marginBottom: 14 }}>
          <Segmented label="Share as" value={as} onChange={setAs} options={[{ id: "picture", label: "Picture" }, { id: "text", label: "Text" }]} />
        </View>
      ) : null}
      {verse && missing ? (
        <>
          <ErrorNote>This ayah could not be checked against its source, so there is no card yet. Check your connection.</ErrorNote>
          <Button kind="quiet" label="Try again" onPress={() => { setMissing(false); setAttempt((n) => n + 1); }} style={{ marginTop: 12 }} />
        </>
      ) : verse && !ayah ? (
        <Skeleton height={260} />
      ) : !ready ? (
        <Text variant="secondary" style={{ paddingVertical: 12 }}>{include ? "Write something below to see it on the card." : "These are your private words. Turn on “Include my words” to see what would be shared."}</Text>
      ) : as === "text" ? (
        <View accessible accessibilityLabel={`What will be shared. ${text}`} style={{ gap: 12, paddingVertical: 8 }}>
          {text.split("\n\n").map((part, index) =>
            // The Quran's own words keep their own letterforms and direction.
            part === ayah?.arabic ? <ArabicText key={index} size={26}>{part}</ArabicText> : <Text key={index} variant="note">{part}</Text>,
          )}
        </View>
      ) : (
        <View ref={card} collapsable={false}>
          <ShareCard ayah={ayah ?? undefined} reference={ayah ? verseLabel(ayah.key) : undefined} fact={fact} words={include ? mine.trim() : undefined} wordsLabel={wordsLabel} />
        </View>
      )}
      {own ? <Row first kind="switch" title="Include my words" sub="Off unless you choose it" value={include} onPress={() => setInclude(!include)} /> : null}
      {own && include ? (
        <View style={{ marginTop: 4 }}>
          <NoteInput label="Words to share" value={mine} onChangeText={setEdited} editable={!busy} maxLength={as === "picture" ? CARD_WORDS_LIMIT : undefined} minHeight={96} />
          <Text variant="small" style={{ marginTop: 6 }}>Change them here for this share only. What you kept stays as it is.</Text>
          {edited !== null ? <Button kind="text" label="Use my words as I wrote them" onPress={() => setEdited(null)} /> : null}
        </View>
      ) : null}
      {failed ? <ErrorNote>That could not be shared. Nothing was sent. Please try again.</ErrorNote> : null}
      <Button label={as === "picture" ? "Share this picture" : "Share this text"} icon="share" disabled={!ready} busy={busy} onPress={() => void share()} style={{ marginTop: 14 }} />
      <Text variant="small" center style={{ marginTop: 12 }}>Your name and account are never included.</Text>
    </Sheet>
  );
}
