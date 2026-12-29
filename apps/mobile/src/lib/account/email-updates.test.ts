import { describe, expect, it } from "vitest";
import { emailUpdatesChoice, wantsEmailUpdates } from "./email-updates";

describe("email updates", () => {
  it("counts only an explicit yes", () => {
    expect(wantsEmailUpdates({ email_updates: true })).toBe(true);
    for (const metadata of [undefined, null, {}, { email_updates: false }, { email_updates: "true" }, { email_updates: 1 }]) {
      expect(wantsEmailUpdates(metadata)).toBe(false);
    }
  });

  it("records the choice and when it was made", () => {
    const now = new Date("2026-12-29T20:00:00Z");
    expect(emailUpdatesChoice(true, now)).toEqual({ email_updates: true, email_updates_at: "2026-12-29T20:00:00.000Z" });
    expect(emailUpdatesChoice(false, now).email_updates).toBe(false);
  });
});
