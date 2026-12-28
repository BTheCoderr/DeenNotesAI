export const LIVE_ACTIVITY_MAX_MS = 8 * 60 * 60 * 1000;

export type LiveActivityKind = "iftar" | "fajr" | "next_prayer";

export type LiveActivityEligibility =
  | { ok: true; remainingMs: number }
  | { ok: false; reason: "expired" | "too_far" | "missing" | "duplicate" | "unsupported" | "disabled" };

export function liveActivityEligibility(input: {
  nowMs: number;
  targetMs: number | null;
  enabled: boolean;
  supported: boolean;
  alreadyActive: boolean;
}): LiveActivityEligibility {
  if (!input.supported) return { ok: false, reason: "unsupported" };
  if (!input.enabled) return { ok: false, reason: "disabled" };
  if (input.alreadyActive) return { ok: false, reason: "duplicate" };
  if (input.targetMs == null || !Number.isFinite(input.targetMs)) return { ok: false, reason: "missing" };
  const remainingMs = input.targetMs - input.nowMs;
  if (remainingMs <= 0) return { ok: false, reason: "expired" };
  if (remainingMs > LIVE_ACTIVITY_MAX_MS) return { ok: false, reason: "too_far" };
  return { ok: true, remainingMs };
}

export function reconcileLiveActivity(input: {
  nowMs: number;
  targetMs: number | null;
  locationChanged: boolean;
}): "keep" | "end" | "restart" {
  if (input.targetMs == null || input.targetMs <= input.nowMs) return "end";
  if (input.locationChanged) return "restart";
  return "keep";
}
