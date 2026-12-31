export type SubscriptionTrigger =
  | "onboarding_complete"
  | "first_ai_success"
  | "free_ai_quota_exhausted"
  | "offline_audio_requested"
  | "khutbah_recording_requested"
  | "advanced_reminders_requested"
  | "premium_planner_requested"
  | "settings_membership"
  | "engaged_user_discovery";

export type PresentationType = "inline" | "sheet" | "full" | "none";

export type EntitlementState = "premium" | "free" | "unknown";

export type PresentationContext = {
  reading: boolean;
  audio: boolean;
  recording: boolean;
  prayerOrQibla: boolean;
  composing: boolean;
  offline: boolean;
  purchasesAvailable: boolean;
};

export type PresentationMemory = {
  meaningfulSessions: number;
  lastUnsolicitedAt: number | null;
  dismissals: number;
  cooldownUntil: number | null;
};

export type PresentationDecision = {
  type: PresentationType;
  reason: string;
};

const UNSOLICITED = new Set<SubscriptionTrigger>([
  "onboarding_complete",
  "first_ai_success",
  "engaged_user_discovery",
]);

const DAY = 24 * 60 * 60 * 1000;

export function decideSubscriptionPresentation(input: {
  trigger: SubscriptionTrigger;
  entitlement: EntitlementState;
  explicit: boolean;
  nowMs: number;
  memory: PresentationMemory;
  context: PresentationContext;
}): PresentationDecision {
  if (input.entitlement === "premium" && !(input.explicit && input.trigger === "settings_membership")) {
    return { type: "none", reason: "already_premium" };
  }
  if (input.explicit && input.trigger === "settings_membership") {
    return { type: "full", reason: "explicit_membership" };
  }
  const busy =
    input.context.reading ||
    input.context.audio ||
    input.context.recording ||
    input.context.prayerOrQibla ||
    input.context.composing;
  if (busy && !input.explicit) {
    return { type: "none", reason: "active_task" };
  }
  if (!input.context.purchasesAvailable) {
    return input.explicit ? { type: "full", reason: "purchases_unavailable" } : { type: "none", reason: "purchases_unavailable" };
  }
  if (input.entitlement === "unknown" && !input.explicit) {
    return { type: "none", reason: "unknown_entitlement" };
  }

  const unsolicited = UNSOLICITED.has(input.trigger) && !input.explicit;
  if (unsolicited) {
    if (input.trigger === "onboarding_complete") return { type: "inline", reason: "optional_intro" };
    if (input.memory.meaningfulSessions < 3) return { type: "none", reason: "too_early" };
    if (input.memory.cooldownUntil && input.nowMs < input.memory.cooldownUntil) return { type: "none", reason: "cooldown" };
    // Plus is mentioned once to someone who did not ask, and never again.
    if (input.trigger === "engaged_user_discovery" && input.memory.lastUnsolicitedAt) return { type: "none", reason: "already_mentioned" };
    if (input.memory.lastUnsolicitedAt && input.nowMs - input.memory.lastUnsolicitedAt < 7 * DAY) {
      return { type: "none", reason: "weekly_limit" };
    }
    return { type: "inline", reason: "discovery" };
  }

  if (input.trigger === "settings_membership") return { type: "full", reason: "explicit_membership" };
  if (input.trigger === "free_ai_quota_exhausted") return { type: "sheet", reason: "quota" };
  return { type: "sheet", reason: "contextual" };
}

export function recordUnsolicited(memory: PresentationMemory, nowMs: number): PresentationMemory {
  return { ...memory, lastUnsolicitedAt: nowMs };
}

export function recordDismissal(memory: PresentationMemory, nowMs: number): PresentationMemory {
  const dismissals = memory.dismissals + 1;
  return {
    ...memory,
    dismissals,
    cooldownUntil: dismissals >= 2 ? nowMs + 30 * DAY : memory.cooldownUntil,
  };
}
