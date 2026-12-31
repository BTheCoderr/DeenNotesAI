import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { saveItem, useLibraryMeta } from "../../hooks/useLibrary";
import { Button, IconButton } from "../../design-system/Button";
import { SearchField } from "../../design-system/Fields";
import { Row, Section } from "../../design-system/Row";
import { Sheet } from "../../design-system/Sheet";
import { ErrorNote } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { addFolder, cleanTag, editItem, TAG_LIMIT, type LibraryMeta } from "../../lib/library/meta";
import { editLibrary } from "../../lib/library/meta-storage";
import { cleanVerses, parseVerse, VERSE_LINK_LIMIT, verseLabel, verseRoute } from "../../lib/library/verse-links";
import { tagKey } from "../../lib/notes/organize";

type Target = { id: string; heading: string; /** Ayahs it belongs to by nature. They cannot be unlinked. */ verses?: readonly string[] };

const DID_NOT_SAVE = "That did not save. Please try again.";

/** Folder, topics, linked ayahs and pinning for one thing. Every choice saves at once and stays on this phone. */
export function OrganizeNoteSheet({ open, target, owner, meta, onClose }: { open: boolean; target: Target; owner: string | null; meta: LibraryMeta; onClose: () => void }) {
  const [folderName, setFolderName] = useState("");
  const [tag, setTag] = useState("");
  const [verse, setVerse] = useState("");
  const [error, setError] = useState<{ at: "folder" | "tag" | "verse" | "all"; text: string } | null>(null);
  const item = meta.items[target.id] ?? {};
  const tags = item.tags ?? [];
  const linked = item.verses ?? [];
  const own = cleanVerses(target.verses);
  const used = new Set(tags.map(tagKey));
  const others = [...new Map(Object.values(meta.items).flatMap((row) => row.tags ?? []).map((row) => [tagKey(row), row])).entries()].filter(([key]) => !used.has(key)).slice(0, 6);

  const save = (patch: Parameters<typeof editItem>[2]) => {
    setError(null);
    void saveItem(owner, target.id, patch).catch(() => setError({ at: "all", text: DID_NOT_SAVE }));
  };

  async function newFolder() {
    const id = `f_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      const { before, after } = await editLibrary(owner, (now) => {
        const next = addFolder(now, folderName, id);
        return next ? editItem(next, target.id, { folder: id }) : now;
      });
      if (before === after) return setError({ at: "folder", text: "You already have a folder with that name." });
      setFolderName("");
      setError(null);
    } catch {
      setError({ at: "folder", text: DID_NOT_SAVE });
    }
  }

  function addTag(value: string) {
    const clean = cleanTag(value);
    if (!tagKey(clean)) return;
    if (tags.length >= TAG_LIMIT) return setError({ at: "tag", text: `A note can have ${TAG_LIMIT} topics. Remove one first.` });
    if (!used.has(tagKey(clean))) save({ tags: [...tags, clean] });
    setTag("");
  }

  function addVerse() {
    const key = parseVerse(verse);
    if (!key) return setError({ at: "verse", text: "There is no ayah by that number. Try 18:10 or Al-Kahf 10." });
    if (linked.length >= VERSE_LINK_LIMIT) return setError({ at: "verse", text: `A note can link ${VERSE_LINK_LIMIT} ayahs. Remove one first.` });
    if (!own.includes(key) && !linked.includes(key)) save({ verses: [...linked, key] });
    setVerse("");
    setError(null);
  }

  const problem = (at: NonNullable<typeof error>["at"]) => (error?.at === at ? <ErrorNote>{error.text}</ErrorNote> : null);

  return (
    <Sheet open={open} title="Organize" onClose={onClose}>
      <Text variant="small">{target.heading}</Text>
      {problem("all")}
      <Row first kind="switch" title="Keep at the top" value={Boolean(item.pinned)} onPress={() => save({ pinned: !item.pinned })} />

      <Section title="Folder" top={14}>
        <Row first kind="choice" title="Inbox" sub="Not in a folder" selected={!item.folder} onPress={() => save({ folder: null })} />
        {meta.folders.map((folder) => (
          <Row key={folder.id} kind="choice" title={folder.name} selected={item.folder === folder.id} onPress={() => save({ folder: folder.id })} />
        ))}
        <Adder label="New folder" placeholder="Name a new folder" action="Add folder" value={folderName} onChange={setFolderName} onAdd={() => void newFolder()} />
        {problem("folder")}
      </Section>

      <Section title="Topics" top={22}>
        {tags.map((row, index) => (
          <Removable key={tagKey(row)} label={`Remove the topic ${row}`} onRemove={() => save({ tags: tags.filter((other) => other !== row) })}>
            <Text variant="rowTitle" style={{ paddingVertical: 12, marginTop: index ? 0 : 2 }}>#{row}</Text>
          </Removable>
        ))}
        <Adder label="New topic" placeholder="Patience, family, Ramadan" action="Add topic" value={tag} onChange={setTag} onAdd={() => addTag(tag)} />
        {problem("tag")}
        {others.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 4 }}>
            {others.map(([key, row]) => (
              <Button key={key} kind="text" label={`#${row}`} hint="Adds this topic" onPress={() => addTag(row)} />
            ))}
          </View>
        ) : null}
      </Section>

      <Section title="Ayahs" top={22}>
        {own.map((key) => (
          <Text key={key} variant="rowTitle" style={{ paddingVertical: 12 }}>{verseLabel(key)}</Text>
        ))}
        {linked.filter((key) => !own.includes(key)).map((key) => (
          <Removable key={key} label={`Unlink ${verseLabel(key)}`} onRemove={() => save({ verses: linked.filter((other) => other !== key) })}>
            <Text variant="rowTitle" style={{ paddingVertical: 12 }}>{verseLabel(key)}</Text>
          </Removable>
        ))}
        <Adder label="Link an ayah" placeholder="18:10 or Al-Kahf 10" action="Link ayah" value={verse} onChange={setVerse} onAdd={addVerse} />
        {problem("verse")}
      </Section>
      <Text variant="small" style={{ marginTop: 18 }}>Folders, topics and links stay on this phone.</Text>
      <Button label="Done" onPress={onClose} style={{ marginTop: 14 }} />
    </Sheet>
  );
}

function Removable({ label, onRemove, children }: { label: string; onRemove: () => void; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <View style={{ flex: 1 }}>{children}</View>
      <IconButton icon="close" iconSize={20} label={label} onPress={onRemove} />
    </View>
  );
}

export function Adder({ label, placeholder, action, value, onChange, onAdd }: { label: string; placeholder: string; action: string; value: string; onChange: (text: string) => void; onAdd: () => void }) {
  return (
    <View style={{ marginTop: 8 }}>
      <SearchField icon={false} label={label} placeholder={placeholder} value={value} onChangeText={onChange} maxLength={60} returnKeyType="done" submitBehavior="submit" onSubmitEditing={onAdd} />
      {value.trim() ? <Button kind="text" label={action} onPress={onAdd} /> : null}
    </View>
  );
}

/** Sits under a note: the ayahs it is linked to, and one row that opens the sheet above. */
export function NoteOrganizer({ target, owner }: { target: Target; owner: string | null }) {
  const router = useRouter();
  const meta = useLibraryMeta(owner);
  const [open, setOpen] = useState(false);
  if (!meta) return null;
  const item = meta.items[target.id];
  const folder = meta.folders.find((row) => row.id === item?.folder)?.name ?? "Inbox";
  const linked = cleanVerses([...(target.verses ?? []), ...(item?.verses ?? [])]);
  return (
    <View style={{ marginTop: 22 }}>
      {linked.map((key, index) => (
        <Row key={key} first={index === 0} title={verseLabel(key)} sub="Open in the Quran" onPress={() => router.push(verseRoute(key))} />
      ))}
      <Row first={!linked.length} title="Organize" sub={[folder, ...(item?.tags ?? []).map((tag) => `#${tag}`)].join(", ")} onPress={() => setOpen(true)} />
      <OrganizeNoteSheet open={open} target={target} owner={owner} meta={meta} onClose={() => setOpen(false)} />
    </View>
  );
}
