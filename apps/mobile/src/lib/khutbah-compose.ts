import type { KhutbahRecordingMeta } from "../contracts/khutbah-recording";
import { KHUTBAH_ATTACHMENT_LINE_PREFIX } from "../contracts/khutbah-recording";

/** "0:42", "12:05" or "1:02:05". */
export function formatDurationShort(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const two = (value: number) => String(value).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/**
 * Stable prefix for prompts + future transcript injection (append after this block).
 */
export function composeKhutbahReflectionRawInput(userNotes: string, meta: KhutbahRecordingMeta): string {
  const dur = formatDurationShort(meta.durationMillis);
  const header = `${KHUTBAH_ATTACHMENT_LINE_PREFIX} Duration ~${dur}. Recording id ${meta.id} (local).\n`;
  const body = userNotes.trim();
  if (!body) {
    return `${header}\nWhat I want to remember from this khutbah (add below on replay):\n`;
  }
  return `${header}\n${body}`;
}
