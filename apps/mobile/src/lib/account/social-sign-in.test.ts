import { describe, expect, it } from "vitest";
import { isNewAccount, readSocialReturn, socialProvidersFrom, usesApple } from "./social-sign-in";

describe("social sign-in", () => {
  it("offers only providers that are clearly on", () => {
    expect(socialProvidersFrom({ external: { apple: true, google: false }, mailer_autoconfirm: false })).toEqual({ apple: true, google: false });
    for (const odd of [null, undefined, {}, { external: { apple: "true" }, mailer_autoconfirm: false }]) {
      expect(socialProvidersFrom(odd)).toEqual({ apple: false, google: false });
    }
  });

  it("offers none while emails are accepted without confirmation", () => {
    const external = { apple: true, google: true };
    expect(socialProvidersFrom({ external, mailer_autoconfirm: true })).toEqual({ apple: false, google: false });
    expect(socialProvidersFrom({ external })).toEqual({ apple: false, google: false });
  });

  it("reads the session that comes back", () => {
    expect(readSocialReturn("deennotes://auth#access_token=a.b.c&refresh_token=r&token_type=bearer")).toEqual({ kind: "session", access_token: "a.b.c", refresh_token: "r" });
    expect(readSocialReturn("deennotes://auth/#access_token=a&refresh_token=r").kind).toBe("session");
  });

  it("tells a change of mind from a failure", () => {
    expect(readSocialReturn("deennotes://auth?error=access_denied").kind).toBe("cancelled");
    expect(readSocialReturn("deennotes://auth#error=server_error&error_code=unexpected_failure").kind).toBe("failed");
    expect(readSocialReturn("deennotes://auth#access_token=a").kind).toBe("failed");
    expect(readSocialReturn("deennotes://auth").kind).toBe("failed");
  });

  it("ignores an answer from another address", () => {
    expect(readSocialReturn("https://example.com/#access_token=a&refresh_token=r").kind).toBe("failed");
    expect(readSocialReturn("deennotes://authority#access_token=a&refresh_token=r").kind).toBe("failed");
  });

  it("knows a new account from a returning one", () => {
    expect(isNewAccount({ created_at: "2026-12-29T20:00:00Z", last_sign_in_at: "2026-12-29T20:00:01Z" })).toBe(true);
    expect(isNewAccount({ created_at: "2026-12-01T20:00:00Z", last_sign_in_at: "2026-12-29T20:00:01Z" })).toBe(false);
    expect(isNewAccount({})).toBe(false);
    expect(isNewAccount(null)).toBe(false);
  });

  it("spots an account opened with Apple", () => {
    expect(usesApple({ app_metadata: { provider: "email", providers: ["email", "apple"] } })).toBe(true);
    expect(usesApple({ identities: [{ provider: "apple" }] })).toBe(true);
    expect(usesApple({ app_metadata: { provider: "google", providers: ["google"] }, identities: [] })).toBe(false);
    expect(usesApple(null)).toBe(false);
  });
});
