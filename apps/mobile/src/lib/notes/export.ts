import { formatDurationShort } from "../khutbah-compose";
import { listKhutbahRecordings } from "../khutbah-recordings-storage";
import { ayahReference } from "../quran/surah-names";
import { localNoteText, readReflectionLibrary } from "../reflection-library";
import { readLibraryMeta } from "../library/meta-storage";
import { splitVerse } from "../library/verse-links";
import { listAyahNotes } from "./ayah-notes";

type Written = { id: string; heading: string; body: string; at: number };

function asText({ heading, body, at, about }: Written & { about: string[] }): string {
  const day = new Date(at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  return `${heading}\n${[day, ...about].join("\n")}\n\n${body}`;
}

/** Everything the person wrote that is kept on this phone, newest first. */
export async function allNotesAsText(owner: string | null): Promise<{ text: string; count: number }> {
  const [ayahs, notes, recordings, meta] = await Promise.all([listAyahNotes(owner), readReflectionLibrary(owner), listKhutbahRecordings(owner), readLibraryMeta(owner)]);
  /** How the note was arranged, so a copy kept elsewhere loses nothing. */
  const arrangement = (id: string) => {
    const item = meta.items[id];
    const folder = meta.folders.find((row) => row.id === item?.folder)?.name;
    const verses = (item?.verses ?? []).map(splitVerse).map(({ chapter, verse }) => ayahReference(chapter, verse));
    return [
      folder ? `Folder: ${folder}` : "",
      item?.tags?.length ? `Topics: ${item.tags.join(", ")}` : "",
      verses.length ? `Ayahs: ${verses.join(", ")}` : "",
    ].filter(Boolean);
  };
  const written: Written[] = [
    ...ayahs.map((row) => ({ id: `ayah-${row.chapter}-${row.verse}`, heading: ayahReference(row.chapter, row.verse), body: row.body, at: row.updatedAt })),
    ...notes.map((row) => ({ id: row.id, heading: row.title, body: [localNoteText(row), row.main_reminder?.trim() && row.short_summary?.trim() ? `Takeaway: ${row.short_summary.trim()}` : ""].filter(Boolean).join("\n\n"), at: Date.parse(row.created_at) })),
    ...recordings.map((row) => ({
      id: row.id,
      heading: row.title?.trim() || "Khutbah recording",
      body: [
        ...(row.markersMs ?? []).flatMap((ms) => (row.markerNotes?.[ms] ? [`${formatDurationShort(ms)}  ${row.markerNotes[ms]}`] : [])),
        row.note?.trim() ?? "",
      ]
        .filter(Boolean)
        .join("\n"),
      at: Date.parse(row.createdAt),
    })),
  ]
    .filter((row) => row.body.trim())
    .sort((a, b) => b.at - a.at);
  return { text: written.map((row) => asText({ ...row, about: arrangement(row.id) })).join("\n\n\n"), count: written.length };
}
