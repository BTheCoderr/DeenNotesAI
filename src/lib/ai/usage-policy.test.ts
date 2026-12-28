import { expect, test } from "vitest";
import { dailyCap, subscriptionAccess, subscriptionAccessDetail } from "./usage-policy";

test("an absent or malformed daily budget cannot enable paid calls", () => {
  for (const raw of [undefined,"","0","-5","1e2"," 20","1.1","9999999999"]) expect(dailyCap(raw)).toBe(0);
  expect(dailyCap("30")).toBe(30);
});
test("only an active, matching subscription grants Plus", () => {
  const now = Date.parse("2026-12-27T00:00:00Z");
  const payload = (expiry: string | null, sandbox = false, grace?: string, refunded?: string) => ({
    subscriber:{entitlements:{Plus:{product_identifier:"monthly",expires_date:expiry,grace_period_expires_date:grace}},
      subscriptions:{monthly:{is_sandbox:sandbox,refunded_at:refunded}}}
  });
  const check = (v: unknown) => subscriptionAccess(v,"Plus",now,false);
  expect(check({isPremium:true})).toBe("unknown");
  expect(check({subscriber:{entitlements:{},subscriptions:{}}})).toBe("free");
  expect(check(payload("2027-01-01"))).toBe("plus");
  expect(check(payload("2026-12-26"))).toBe("free");
  expect(check(payload("2026-12-26",false,"2027-01-01"))).toBe("plus");
  expect(check(payload("2027-01-01",false,undefined,"2026-01-01"))).toBe("free");
  expect(check(payload("2027-01-01",true))).toBe("unknown");
  expect(subscriptionAccessDetail(payload("2027-01-01", true), "Plus", now, false)).toEqual({
    access: "unknown",
    reason: "sandbox",
  });
  expect(check(payload(null))).toBe("unknown");
  expect(check(payload("broken"))).toBe("unknown");
});
