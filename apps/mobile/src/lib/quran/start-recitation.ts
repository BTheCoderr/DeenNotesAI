import { fetchVerseAudio } from "../../api/quran";
import { discardCachedAudio, getAudioCacheRow } from "./audio-cache";

export type RecitationSource = "cache" | "stream";

const LOOKUP_TIMEOUT_MS = 15_000;
const RETRY_AFTER_MS = 1_200;

function within<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("recitation_lookup_timeout")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/**
 * Starts one ayah: the saved copy when there is one, otherwise the stream.
 * A saved file that will not play is dropped and streamed instead. A stream gets one more try after a moment,
 * so a short gap in the connection does not end a surah. `play` resolves false when a newer request took over.
 */
export async function startRecitation(opts: {
  reciterId: string;
  surah: number;
  ayah: number;
  play: (uri: string) => Promise<boolean>;
  stillWanted: () => boolean;
  onSource?: (source: RecitationSource) => void;
}): Promise<boolean> {
  const { reciterId, surah, ayah, play, stillWanted } = opts;
  const row = await getAudioCacheRow(reciterId, surah, ayah).catch(() => null);
  if (!stillWanted()) return false;
  if (row?.status === "ready" && row.localUri) {
    opts.onSource?.("cache");
    try {
      return await play(row.localUri);
    } catch {
      if (!stillWanted()) return false;
      await discardCachedAudio(reciterId, surah, ayah).catch(() => {});
    }
  }
  opts.onSource?.("stream");
  for (let attempt = 0; ; attempt++) {
    try {
      const { audioUrl } = await within(fetchVerseAudio(surah, ayah, reciterId), LOOKUP_TIMEOUT_MS);
      if (!stillWanted()) return false;
      return await play(audioUrl);
    } catch (error) {
      if (!stillWanted()) return false;
      if (attempt > 0) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
      if (!stillWanted()) return false;
    }
  }
}
