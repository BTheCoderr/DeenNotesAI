import { formatDurationShort } from "../khutbah-compose";
import { listKhutbahRecordings } from "../khutbah-recordings-storage";
import { ayahReference } from "../quran/surah-names";
import { localNoteText, readReflectionLibrary } from "../reflection-library";
import { listAyahNotes } from "./ayah-notes";

type Written = { heading: string; body: string; at: number };

function asText({ heading, body, at }: Written): string {
  const day = new Date(at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  return `${heading}\n${day}\n\n${body}`;
}

/** Everything the person wrote that is kept on this phone, newest first. */
export async function allNotesAsText(owner: string | null): Promise<{ text: string; count: number }> {
  const [ayahs, notes, recordings] = await Promise.all([listAyahNotes(owner), readReflectionLibrary(owner), listKhutbahRecordings(owner)]);
  const written: Written[] = [
    ...ayahs.map((row) => ({ heading: ayahReference(row.chapter, row.verse), body: row.body, at: row.updatedAt })),
    ...notes.map((row) => ({ heading: row.title, body: [localNoteText(row), row.main_reminder?.trim() && row.short_summary?.trim() ? `Takeaway: ${row.short_summary.trim()}` : ""].filter(Boolean).join("\n\n"), at: Date.parse(row.created_at) })),
    ...recordings.map((row) => ({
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
  return { text: written.map(asText).join("\n\n\n"), count: written.length };
}
