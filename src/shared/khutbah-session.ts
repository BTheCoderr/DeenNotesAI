export function recordingMarkers(raw: unknown, duration: number): number[] {
  if (!Array.isArray(raw) || !Number.isFinite(duration) || duration <= 0) return [];
  const markers = raw.filter((n): n is number =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n < duration);
  return Array.from(new Set(markers)).sort((a, b) => a - b);
}

// Display range only. Absence of a level is distinct from a quiet microphone.
export function meterLevel(db: unknown): number | null {
  if (typeof db !== "number" || !Number.isFinite(db)) return null;
  return Math.max(0, Math.min(1, (db + 60) / 60));
}

export const MARKER_NOTE_LIMIT = 500;

export function markerNotes(raw: unknown, markers: readonly number[]): Record<string, string> {
  const result: Record<string, string> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return result;
  for (const ms of markers) {
    const value = (raw as Record<string, unknown>)[String(ms)];
    if (typeof value === "string" && value.trim()) result[String(ms)] = value.trim().slice(0, MARKER_NOTE_LIMIT);
  }
  return result;
}

export function matchesRecording(row: { title?: string; markerNotes?: Record<string, string> }, query: string) {
  const fold = (s: string) => s.normalize("NFKC").toLowerCase()
    .replace(/[\u0640\u064B-\u065F\u0670]/g, "").replace(/\s+/g, " ").trim();
  const needle = fold(query);
  return !needle || [row.title ?? "", ...Object.values(row.markerNotes ?? {})]
    .some(value => fold(value).includes(needle));
}
