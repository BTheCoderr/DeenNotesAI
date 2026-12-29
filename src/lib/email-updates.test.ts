import { describe, expect, it } from "vitest";

import { emailUpdatesData, wantsEmailUpdates } from "./email-updates";

describe("email updates choice", () => {
  it("uses the keys shared with the iPhone app", () => {
    expect(emailUpdatesData(false, new Date("2026-12-29T20:00:00Z"))).toEqual({
      email_updates: false,
      email_updates_at: "2026-12-29T20:00:00.000Z",
    });
  });

  it("counts only a clear yes", () => {
    expect(wantsEmailUpdates({ email_updates: true })).toBe(true);
    expect(wantsEmailUpdates({ email_updates: "true" })).toBe(false);
    expect(wantsEmailUpdates({})).toBe(false);
    expect(wantsEmailUpdates(undefined)).toBe(false);
  });
});
