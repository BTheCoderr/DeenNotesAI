/** Closed vocabulary for opt-in aggregate product counts. Never pass user-entered text. */
export type ProductMetric = { metric: string; dimension?: string };

const SIMPLE: Record<string, string> = {
  onboarding_started: "onboarding_started",
  onboarding_completed: "onboarding_completed",
  onboarding_skipped: "onboarding_skipped",
  first_reflection_saved: "activated",
  paywall_shown: "premium_prompt_requested",
  paywall_viewed: "paywall_viewed",
  paywall_dismissed: "premium_dismissed",
  purchase_attempt: "purchase_attempt",
  purchase_started: "purchase_started",
  purchase_success: "purchase_success",
  purchase_completed: "purchase_completed",
  purchase_cancelled: "purchase_cancelled",
  purchase_failed: "purchase_failed",
  restore_attempt: "restore_attempt",
  restore_success: "restore_success",
  restore_completed: "restore_completed",
  restore_failed: "restore_failed",
  // That some journey was used. Never which one, its theme, a day or an ayah.
  journey_viewed: "journey_viewed",
  journey_started: "journey_started",
  journey_resumed: "journey_resumed",
  journey_completed: "journey_completed",
  collection_created: "collection_created",
  reminder_enabled: "reminder_enabled",
  share_completed: "share_completed",
  // Quality counts. The link and the file are never named.
  deep_link_success: "deep_link_success",
  deep_link_failure: "deep_link_failure",
  storage_failed: "storage_failed",
};

const TRIGGER_CATEGORIES = ["membership", "quota", "feature", "discovery"];
const PLAN_CATEGORIES = ["monthly", "annual"];

const OUTCOMES = ["purchased", "restored", "cancelled", "already_entitled", "error", "fallback_custom"];

export function toProductMetric(event: string, attrs?: Record<string, unknown>): ProductMetric | null {
  if (Object.prototype.hasOwnProperty.call(SIMPLE, event)) return { metric: SIMPLE[event] };
  if (event === "onboarding_step_view") {
    const step = attrs?.step;
    if (typeof step === "number" && Number.isInteger(step) && step >= 1 && step <= 6) {
      return { metric: event, dimension: String(step) };
    }
  }
  if (event === "retention_session") {
    const age = attrs?.day_age;
    if (typeof age === "number" && Number.isInteger(age) && age >= 0 && age <= 30) {
      return { metric: "daily_open", dimension: String(age) };
    }
    if (age === "later") return { metric: "daily_open", dimension: "later" };
  }
  if (event === "paywall_rc_outcome" && typeof attrs?.outcome === "string" && OUTCOMES.includes(attrs.outcome)) {
    return { metric: "premium_outcome", dimension: attrs.outcome };
  }
  if (event === "paywall_trigger" && typeof attrs?.category === "string" && TRIGGER_CATEGORIES.includes(attrs.category)) {
    return { metric: "paywall_trigger", dimension: attrs.category };
  }
  if (event === "subscription_plan_selected" && typeof attrs?.plan === "string" && PLAN_CATEGORIES.includes(attrs.plan)) {
    return { metric: "subscription_plan_selected", dimension: attrs.plan };
  }
  // Religious feature usage and trial callbacks (which may repeat) are deliberately excluded.
  return null;
}

/** Defense-in-depth for transport: discard unexpected metric names or dimensions. */
export function validateProductMetric(metric: unknown, dimension: unknown): ProductMetric | null {
  if (typeof metric !== "string") return null;
  if (Object.values(SIMPLE).includes(metric) && dimension === undefined) return { metric };
  if (metric === "onboarding_step_view" && typeof dimension === "string" && /^[1-6]$/.test(dimension)) {
    return { metric, dimension };
  }
  if (metric === "daily_open" && typeof dimension === "string" && /^(later|[0-9]|[12][0-9]|30)$/.test(dimension)) {
    return { metric, dimension };
  }
  if (metric === "premium_outcome" && typeof dimension === "string" && OUTCOMES.includes(dimension)) {
    return { metric, dimension };
  }
  if (metric === "paywall_trigger" && typeof dimension === "string" && TRIGGER_CATEGORIES.includes(dimension)) {
    return { metric, dimension };
  }
  if (metric === "subscription_plan_selected" && typeof dimension === "string" && PLAN_CATEGORIES.includes(dimension)) {
    return { metric, dimension };
  }
  return null;
}

export function civilDayIndex(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}
export function retentionAge(firstDay: number, today: number): number | "later" | null {
  if (!Number.isInteger(firstDay) || !Number.isInteger(today) || today < firstDay) return null;
  const age = today - firstDay;
  return age <= 30 ? age : "later";
}
