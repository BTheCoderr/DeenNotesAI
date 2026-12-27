export function dailyCap(raw: string | undefined) {
  if (!raw || !/^[1-9]\d{0,8}$/.test(raw)) return 0;
  return Number(raw);
}

type Access = "plus" | "free" | "unknown";
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// Only the configured subscription entitlement from a server lookup can grant Plus.
export function subscriptionAccess(raw: unknown, name: string, now: number, sandbox: boolean): Access {
  if (!record(raw) || !record(raw.subscriber)) return "unknown";
  const { entitlements, subscriptions } = raw.subscriber;
  if (!record(entitlements) || !record(subscriptions) || !name) return "unknown";
  if (!Object.prototype.hasOwnProperty.call(entitlements, name)) return "free";
  const grant = entitlements[name];
  if (!record(grant) || typeof grant.product_identifier !== "string") return "unknown";
  const sub = subscriptions[grant.product_identifier];
  if (!record(sub) || typeof sub.is_sandbox !== "boolean") return "unknown";
  if (sub.is_sandbox && !sandbox) return "unknown";
  if (sub.refunded_at) return "free";
  if (typeof grant.expires_date !== "string") return "unknown";
  const expiry = Date.parse(grant.expires_date);
  if (!Number.isFinite(expiry)) return "unknown";
  const grace = grant.grace_period_expires_date;
  return expiry > now || (typeof grace === "string" && Date.parse(grace) > now) ? "plus" : "free";
}
