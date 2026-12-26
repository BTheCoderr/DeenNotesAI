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
