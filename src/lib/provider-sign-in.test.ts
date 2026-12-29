import { describe, expect, it } from "vitest";

import { pendingValue, providersFrom, readPending } from "./provider-sign-in";

describe("providersFrom", () => {
  it("shows nothing until a provider is switched on", () => {
    expect(providersFrom({ mailer_autoconfirm: false, external: { google: false, apple: false } }, true)).toEqual([]);
    expect(providersFrom(null)).toEqual([]);
    expect(providersFrom({ message: "down" })).toEqual([]);
  });

  it("keeps Apple hidden when only the iPhone app is set up for it", () => {
    const settings = { mailer_autoconfirm: false, external: { google: true, apple: true } };
    expect(providersFrom(settings, false)).toEqual(["google"]);
    expect(providersFrom(settings, true)).toEqual(["apple", "google"]);
  });
});

describe("providersFrom without email confirmation", () => {
  it("offers no provider, because accounts are joined by email", () => {
    const external = { google: true, apple: true };
    expect(providersFrom({ mailer_autoconfirm: true, external }, true)).toEqual([]);
    expect(providersFrom({ external }, true)).toEqual([]);
  });
});

describe("pending provider sign-in", () => {
  it("survives the trip through a cookie, encoded or decoded", () => {
    const pending = { next: "/app/new", emailUpdates: true };
    expect(readPending(pendingValue(pending))).toEqual(pending);
    expect(readPending(decodeURIComponent(pendingValue(pending)))).toEqual(pending);
  });

  it("does not trust the cookie", () => {
    expect(readPending(undefined)).toBeNull();
    expect(readPending("{broken")).toEqual({ next: "/app", emailUpdates: false });
    expect(readPending('{"next":"https://evil.example","emailUpdates":"yes"}')).toEqual({
      next: "/app",
      emailUpdates: false,
    });
  });
});
