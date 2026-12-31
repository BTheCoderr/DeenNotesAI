import { labelForNoteType } from "../../contracts/note-types";
import type { DeenNoteRow } from "../../api/hooks/useDeenNotes";
import { mergeReadingProgress, getQuranReadingProgress, removeQuranBookmarkForAyah } from "../../services/quranReadingService";
import type { QuranBookmarkV1 } from "../../types/quran-reading";
import { checkedVerseKey } from "@shared/chapter-verse-counts";
import { formatDurationShort } from "../khutbah-compose";
import { listKhutbahRecordings } from "../khutbah-recordings-storage";
import { deleteAyahNote, listAyahNotes } from "../notes/ayah-notes";
import type { NoteEntry } from "../notes/entries";
import { ayahReference, surahName } from "../quran/surah-names";
import { readRamadanCompanion, writeRamadanCompanion } from "../ramadan/companion-storage";
import { appendLocalReflection, localNoteText, readReflectionLibrary, removeLocalReflection } from "../reflection-library";
import type { LibraryMeta } from "./meta";
import { cleanVerses, splitVerse, verseRoute, versesFromRefs } from "./verse-links";

export function kindOf(noteType: string | null): NoteEntry["kind"] {
  if (noteType === "quran_reflection") return "ayah";
  if (noteType === "khutbah" || noteType === "lecture") return "khutbah";
  return "notes";
}

/** Duas are stored as plain text with no id, so the id comes from the words themselves. */
export function duaId(text: string): string {
  let hash = 5381;
  for (const char of text) hash = ((hash * 33) ^ char.codePointAt(0)!) >>> 0;
  return `dua-${hash.toString(36)}-${text.length}`;
}

async function ayahNotes(owner: string | null): Promise<NoteEntry[]> {
  return (await listAyahNotes(owner)).map((row) => ({
    id: `ayah-${row.chapter}-${row.verse}`,
    kind: "ayah",
    heading: ayahReference(row.chapter, row.verse),
    body: row.body,
    at: row.updatedAt,
    href: `/notes/ayah-${row.chapter}-${row.verse}`,
    verses: [`${row.chapter}:${row.verse}`],
    remove: () => deleteAyahNote(owner, row.chapter, row.verse),
  }));
}

async function ownNotes(owner: string | null): Promise<NoteEntry[]> {
  return (await readReflectionLibrary(owner)).map((row) => ({
    id: row.id,
    kind: kindOf(row.note_type),
    heading: row.title && row.title !== "Personal note" ? row.title : labelForNoteType(row.note_type ?? "plain"),
    body: localNoteText(row) || row.title,
    at: Date.parse(row.created_at),
    href: `/notes/${row.id}`,
    // When a note has both, the second is a personal takeaway.
    search: row.main_reminder?.trim() ? row.short_summary?.trim() || undefined : undefined,
    remove: async () => {
      await removeLocalReflection(row.id, owner);
      return async () => {
        await appendLocalReflection(row, owner);
      };
    },
  }));
}

async function recordings(owner: string | null): Promise<NoteEntry[]> {
  return (await listKhutbahRecordings(owner)).map((row) => {
    const markers = row.markersMs?.length ?? 0;
    const named = Object.values(row.markerNotes ?? {}).filter(Boolean);
    return {
      id: row.id,
      kind: "khutbah",
      heading: row.title?.trim() || "Untitled recording",
      body: row.note?.trim() || named.join(", ") || [formatDurationShort(row.durationMillis), markers ? `${markers} ${markers === 1 ? "marker" : "markers"}` : ""].filter(Boolean).join(", "),
      at: Date.parse(row.createdAt),
      href: `/recordings/${row.id}`,
      search: named.join(" "),
    };
  });
}

async function duas(owner: string | null): Promise<NoteEntry[]> {
  const seen = new Set<string>();
  return (await readRamadanCompanion(owner)).duas.flatMap((text) => {
    const id = duaId(text);
    if (seen.has(id)) return [];
    seen.add(id);
    return {
      id,
      kind: "dua" as const,
      heading: "Dua",
      body: text,
      at: 0,
      href: "/ramadan" as const,
      remove: async () => {
        const state = await readRamadanCompanion(owner);
        await writeRamadanCompanion(owner, { ...state, duas: state.duas.filter((row) => row !== text) });
        return async () => {
          const now = await readRamadanCompanion(owner);
          if (!now.duas.includes(text)) await writeRamadanCompanion(owner, { ...now, duas: [...now.duas, text] });
        };
      },
    };
  });
}

export const bookmarkId = (row: Pick<QuranBookmarkV1, "surahId" | "ayah">) => `mark-${row.surahId}-${row.ayah}`;

/** Takes a bookmark away. Resolves to a function that puts it back exactly as it was. */
export async function removeBookmark(row: QuranBookmarkV1): Promise<() => Promise<void>> {
  await removeQuranBookmarkForAyah(row.surahId, row.ayah);
  return async () => {
    const rest = ((await getQuranReadingProgress()).bookmarks ?? []).filter((mark) => mark.surahId !== row.surahId || mark.ayah !== row.ayah);
    await mergeReadingProgress({ bookmarks: [row, ...rest] });
  };
}

/** Bookmarks belong to this phone, as they always have, not to one account. */
async function bookmarks(): Promise<NoteEntry[]> {
  return ((await getQuranReadingProgress()).bookmarks ?? []).flatMap((row: QuranBookmarkV1) => {
    const key = checkedVerseKey(row.surahId, row.ayah);
    if (!key) return [];
    return {
      id: bookmarkId(row),
      kind: "bookmark" as const,
      heading: ayahReference(row.surahId, row.ayah),
      body: row.note?.trim() || "Bookmarked ayah",
      at: row.createdAt,
      href: verseRoute(key),
      verses: [key],
      remove: () => removeBookmark(row),
    };
  });
}

/** Everything kept on this phone. One unreadable store never hides the others. */
export async function phoneEntries(owner: string | null): Promise<{ entries: NoteEntry[]; missing: boolean }> {
  const results = await Promise.allSettled([ayahNotes(owner), ownNotes(owner), recordings(owner), duas(owner), bookmarks()]);
  return {
    entries: results.flatMap((row) => (row.status === "fulfilled" ? row.value : [])),
    missing: results.some((row) => row.status === "rejected"),
  };
}

export type CloudListRow = Pick<DeenNoteRow, "id" | "title" | "note_type" | "created_at" | "short_summary" | "main_reminder"> &
  Partial<Pick<DeenNoteRow, "raw_input" | "summary" | "key_reminders" | "action_steps" | "reflection_questions" | "dua_prompts" | "quran_refs">>;

const words = (value: unknown): string => (Array.isArray(value) ? value.filter((row) => typeof row === "string").join(" ") : typeof value === "string" ? value : "");

export function cloudEntry(row: CloudListRow): NoteEntry {
  return {
    id: row.id,
    kind: kindOf(row.note_type),
    heading: row.title,
    body: (row.main_reminder?.trim() || row.short_summary?.trim() || row.title) ?? "",
    at: Date.parse(row.created_at),
    href: `/notes/${row.id}`,
    search: [row.raw_input, row.summary, row.short_summary, row.key_reminders, row.action_steps, row.reflection_questions, row.dua_prompts].map(words).filter(Boolean).join(" "),
    verses: versesFromRefs(row.quran_refs),
  };
}

export type JourneyPlace = { slug: string; run: number; day: number; theme: string; title: string };
export type LibraryEntry = NoteEntry & { journey?: JourneyPlace; folder?: string; folderName?: string; tags: string[]; verses: string[]; pinned: boolean; search: string };

/** Joins the notes with how they were arranged. A note in two places is shown once, from the account. */
export function arrange(cloud: readonly NoteEntry[], phone: readonly NoteEntry[], meta: LibraryMeta, arabicNames?: ReadonlyMap<number, string>, journeys?: ReadonlyMap<string, JourneyPlace>): LibraryEntry[] {
  const seen = new Set<string>();
  return [...cloud, ...phone].flatMap((row) => {
    if (seen.has(row.id)) return [];
    seen.add(row.id);
    const item = meta.items[row.id];
    const journey = journeys?.get(row.id);
    const verses = cleanVerses([...(row.verses ?? []), ...(item?.verses ?? [])]);
    const folderName = meta.folders.find((folder) => folder.id === item?.folder)?.name;
    const surahs = [...new Set(verses.map((key) => splitVerse(key).chapter))];
    return {
      ...row,
      verses,
      tags: item?.tags ?? [],
      folder: item?.folder,
      folderName,
      pinned: item?.pinned ?? false,
      ...(journey ? { journey } : {}),
      search: [row.search, folderName, journey?.title, journey?.theme, ...verses, ...surahs.flatMap((n) => [surahName(n), arabicNames?.get(n)])].filter(Boolean).join(" "),
    };
  });
}

/** Written thoughts on one ayah, however they came to be linked to it. A bookmark alone is not a thought. */
export function reflectionsOn(entries: readonly LibraryEntry[], verse: string): LibraryEntry[] {
  return entries.filter((row) => row.kind !== "bookmark" && row.verses.includes(verse)).sort((a, b) => b.at - a.at);
}
