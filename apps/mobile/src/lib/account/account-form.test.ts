import { describe, expect, it } from "vitest";
import { accountErrorText, accountFormProblem, alreadyHasAccount } from "./account-form";

describe("account form", () => {
  it("asks for what is missing", () => {
    expect(accountFormProblem("signIn", " ", "x")).toMatch(/email and password/);
    expect(accountFormProblem("signIn", "a@b.co", "short")).toBeNull();
    expect(accountFormProblem("create", "a@b", "longenough")).toMatch(/complete/);
    expect(accountFormProblem("create", "a@b.co", "seven77")).toMatch(/8 characters/);
    expect(accountFormProblem("create", "a@b.co", "eight888")).toBeNull();
  });
  it("never shows a raw network or server message", () => {
    expect(accountErrorText({ name: "AuthRetryableFetchError", message: "Network request failed", status: 0 })).toMatch(/connection/);
    expect(accountErrorText(new TypeError("Failed to fetch"))).toMatch(/connection/);
    expect(accountErrorText({ status: 400, code: "invalid_credentials" })).toMatch(/do not match/);
    expect(accountErrorText({ status: 500, message: "pq: relation" })).not.toMatch(/pq/);
  });
});

describe("alreadyHasAccount", () => {
  it("spots the answer Supabase gives for an address that is taken", () => {
    expect(alreadyHasAccount({ identities: [] })).toBe(true);
  });

  it("lets a new account through", () => {
    expect(alreadyHasAccount({ identities: [{ provider: "email" }] })).toBe(false);
    expect(alreadyHasAccount({})).toBe(false);
    expect(alreadyHasAccount(null)).toBe(false);
  });
});
