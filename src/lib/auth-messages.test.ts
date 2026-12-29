import { describe, expect, it } from "vitest";

import { alreadyHasAccount, authMessage } from "./auth-messages";

describe("authMessage", () => {
  it("never shows the raw server text", () => {
    const raw = "Database error saving new user";
    expect(authMessage({ status: 500, message: raw })).not.toContain(raw);
  });

  it("tells a rate limit apart from a lost connection", () => {
    expect(authMessage({ status: 429 })).toMatch(/Wait a few minutes/);
    expect(authMessage({ name: "AuthRetryableFetchError", status: 0 })).toMatch(/internet/);
  });

  it("points an existing account to sign-in", () => {
    expect(authMessage({ code: "user_already_exists", status: 422 })).toMatch(/Sign in instead/);
  });
});

describe("alreadyHasAccount", () => {
  it("spots the empty identities list Supabase sends for a used email", () => {
    expect(alreadyHasAccount({ identities: [] })).toBe(true);
  });

  it("does not flag a new account or a missing list", () => {
    expect(alreadyHasAccount({ identities: [{ id: "1" }] })).toBe(false);
    expect(alreadyHasAccount({})).toBe(false);
    expect(alreadyHasAccount(null)).toBe(false);
  });
});
