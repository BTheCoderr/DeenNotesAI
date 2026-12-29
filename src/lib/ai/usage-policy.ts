export function dailyCap(raw: string | undefined) {
  if (!raw || !/^[1-9]\d{0,8}$/.test(raw)) return 0;
  return Number(raw);
}

export type SubscriptionAccess = "plus" | "free" | "unknown";
export type SubscriptionAccessDetail = {
  access: SubscriptionAccess;
  reason?: "sandbox" | "malformed";
};

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function subscriptionAccessDetail(
  raw: unknown,
  name: string,
  now: number,
  sandbox: boolean,
): SubscriptionAccessDetail {
  if (!record(raw) || !record(raw.subscriber)) return { access: "unknown", reason: "malformed" };
  const { entitlements, subscriptions } = raw.subscriber;
  if (!record(entitlements) || !record(subscriptions) || !name) {
    return { access: "unknown", reason: "malformed" };
  }
  if (!Object.prototype.hasOwnProperty.call(entitlements, name)) return { access: "free" };
  const grant = entitlements[name];
  if (!record(grant) || typeof grant.product_identifier !== "string") {
    return { access: "unknown", reason: "malformed" };
  }
  const sub = subscriptions[grant.product_identifier];
  if (!record(sub) || typeof sub.is_sandbox !== "boolean") {
    return { access: "unknown", reason: "malformed" };
  }
  // A test purchase, including App Review's, never grants Plus here. It keeps the five free uses instead of being refused.
  if (sub.is_sandbox && !sandbox) return { access: "free", reason: "sandbox" };
  if (sub.refunded_at) return { access: "free" };
  if (typeof grant.expires_date !== "string") return { access: "unknown", reason: "malformed" };
  const expiry = Date.parse(grant.expires_date);
  if (!Number.isFinite(expiry)) return { access: "unknown", reason: "malformed" };
  const grace = grant.grace_period_expires_date;
  const access: SubscriptionAccess =
    expiry > now || (typeof grace === "string" && Date.parse(grace) > now) ? "plus" : "free";
  return { access };
}

// Only the configured subscription entitlement from a server lookup can grant Plus.
export function subscriptionAccess(
  raw: unknown,
  name: string,
  now: number,
  sandbox: boolean,
): SubscriptionAccess {
  return subscriptionAccessDetail(raw, name, now, sandbox).access;
}
