import { useState } from "react";
import { View } from "react-native";

import { Button } from "../../design-system/Button";
import { Segmented } from "../../design-system/Fields";
import { Row, Section } from "../../design-system/Row";
import { Sheet } from "../../design-system/Sheet";
import { ErrorNote } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { addFolder, removeFolder, renameFolder, restoreFolder, type LibraryMeta } from "../../lib/library/meta";
import { editLibrary } from "../../lib/library/meta-storage";
import type { LibraryEntry } from "../../lib/library/sources";
import { WHENS, whenStarts, type When } from "../../lib/library/when";
import type { NoteFilter } from "../../lib/notes/entries";
import { tagKey, type Order } from "../../lib/notes/organize";
import { showToast } from "../../lib/toast";
import { Adder } from "./OrganizeNote";

/** `folder` is undefined for everything, "inbox" for unfiled things, or a folder's id. */
export type LibraryView = { kind: NoteFilter; folder?: string; tag?: string; /** A journey's slug. Finds its notes even after they were moved to other folders. */ journey?: string; when?: { id: When; from: number }; order: Order };
export const INBOX = "inbox";

const KINDS: { id: NoteFilter; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "ayah", label: "Ayah reflections" },
  { id: "notes", label: "Notes" },
  { id: "khutbah", label: "Khutbah notes and recordings" },
  { id: "dua", label: "Duas" },
  { id: "bookmark", label: "Bookmarks" },
];
export const kindLabel = (kind: NoteFilter) => KINDS.find((row) => row.id === kind)?.label ?? "Everything";

const count = (n: number) => `${n} kept`;

type Props = { open: boolean; onClose: () => void; owner: string | null; meta: LibraryMeta; entries: readonly LibraryEntry[]; view: LibraryView; onView: (view: LibraryView) => void };

export function LibrarySheet({ open, onClose, owner, meta, entries, view, onView }: Props) {
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [error, setError] = useState("");
  const current = meta.folders.find((row) => row.id === view.folder);
  const tags = [...new Map(entries.flatMap((row) => row.tags).map((tag) => [tagKey(tag), tag])).values()].sort((a, b) => a.localeCompare(b));

  const fromJourneys = meta.folders.filter((folder) => folder.journey);
  const journeys = [...new Map(entries.flatMap((row) => (row.journey ? [[row.journey.slug, row.journey.title] as const] : []))).entries()];
  const folderRow = (folder: LibraryMeta["folders"][number]) => (
    <Row key={folder.id} kind="choice" title={folder.name} sub={count(entries.filter((row) => row.folder === folder.id).length)} selected={view.folder === folder.id} onPress={() => onView({ ...view, folder: folder.id })} />
  );

  async function change(action: (now: LibraryMeta) => LibraryMeta | null) {
    try {
      const { before, after } = await editLibrary(owner, (now) => action(now) ?? now);
      if (before === after) return setError("You already have a folder with that name.");
      setName("");
      setRenaming(null);
      setError("");
    } catch {
      setError("That did not save. Please try again.");
    }
  }

  async function remove(id: string) {
    try {
      const { before } = await editLibrary(owner, (now) => removeFolder(now, id));
      onView({ ...view, folder: undefined });
      onClose();
      showToast("Folder removed. What was in it is in the Inbox.", () => void editLibrary(owner, (now) => restoreFolder(now, before, id)).catch(() => showToast("The folder could not be put back.")));
    } catch {
      setError("That did not save. Please try again.");
    }
  }

  return (
    <Sheet open={open} title="Organize" onClose={onClose}>
      <Section title="Order" top={2}>
        <Segmented<Order>
          label="Order"
          value={view.order}
          onChange={(order) => onView({ ...view, order })}
          options={[
            { id: "recent", label: "Newest" },
            { id: "oldest", label: "Oldest" },
            { id: "title", label: "A to Z" },
          ]}
        />
      </Section>

      <Section title="Folders" top={22}>
        <Row first kind="choice" title="All folders" sub={count(entries.length)} selected={!view.folder} onPress={() => onView({ ...view, folder: undefined })} />
        <Row kind="choice" title="Inbox" sub={count(entries.filter((row) => !row.folder).length)} selected={view.folder === INBOX} onPress={() => onView({ ...view, folder: INBOX })} />
        {meta.folders.filter((folder) => !folder.journey).map(folderRow)}
        {fromJourneys.length ? (
          <>
            <Text variant="secondary" tone="goldText" accessibilityRole="header" style={{ fontWeight: "600", marginTop: 14 }}>Journeys</Text>
            {fromJourneys.map(folderRow)}
          </>
        ) : null}
        {current ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
            <Button kind="text" label={`Rename ${current.name}`} onPress={() => { setRenaming(current.id); setName(current.name); setError(""); }} />
            <Button kind="text" label={`Remove ${current.name}`} hint="What is in it goes to the Inbox" onPress={() => void remove(current.id)} />
          </View>
        ) : null}
        <Adder
          label={renaming ? "New name for the folder" : "New folder"}
          placeholder="Name a new folder"
          action={renaming ? "Save the name" : "Add folder"}
          value={name}
          onChange={setName}
          onAdd={() => void change((now) => (renaming ? renameFolder(now, renaming, name) : addFolder(now, name, `f_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`)))}
        />
        {error ? <ErrorNote>{error}</ErrorNote> : null}
      </Section>

      <Section title="Show" top={22}>
        {KINDS.map((row, index) => (
          <Row key={row.id} first={index === 0} kind="choice" title={row.label} selected={view.kind === row.id} onPress={() => onView({ ...view, kind: row.id })} />
        ))}
      </Section>

      <Section title="When" top={22}>
        <Row first kind="choice" title="Any time" selected={!view.when} onPress={() => onView({ ...view, when: undefined })} />
        {WHENS.map(({ id, label }) => <Row key={id} kind="choice" title={label} selected={view.when?.id === id} onPress={() => onView({ ...view, when: { id, from: whenStarts(id, Date.now()) } })} />)}
      </Section>

      {journeys.length ? (
        <Section title="From a journey" top={22}>
          <Row first kind="choice" title="Any or none" selected={!view.journey} onPress={() => onView({ ...view, journey: undefined })} />
          {journeys.map(([slug, title]) => (
            <Row key={slug} kind="choice" title={title} sub="Wherever they are filed" selected={view.journey === slug} onPress={() => onView({ ...view, journey: slug })} />
          ))}
        </Section>
      ) : null}

      {tags.length ? (
        <Section title="Topics" top={22}>
          <Row first kind="choice" title="All topics" selected={!view.tag} onPress={() => onView({ ...view, tag: undefined })} />
          {tags.map((tag) => (
            <Row key={tagKey(tag)} kind="choice" title={`#${tag}`} selected={view.tag === tagKey(tag)} onPress={() => onView({ ...view, tag: tagKey(tag) })} />
          ))}
        </Section>
      ) : null}
      <Text variant="small" style={{ marginTop: 18 }}>Open anything you kept and choose Organize to file it. For a dua or a bookmark, press and hold it in the list.</Text>
      <Button label="Done" onPress={onClose} style={{ marginTop: 14 }} />
    </Sheet>
  );
}
