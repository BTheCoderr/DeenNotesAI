import { describe, expect, it } from "vitest";

import { accountGateUrl, needsAccount } from "./account-gate";
import { safeAppPath } from "./safe-app-path";

describe("account gate", () => {
  it("leaves reading and prayer open", () => {
    for (const path of ["/app", "/app/quran", "/app/quran/2/255", "/app/prayer", "/app/settings"]) {
      expect(needsAccount(path)).toBe(false);
    }
  });

  it("asks for an account where something is saved", () => {
    for (const path of ["/app/new", "/app/notes", "/app/notes/abc", "/app/settings/account"]) {
      expect(needsAccount(path)).toBe(true);
    }
    expect(needsAccount("/app/newsletter")).toBe(false);
  });

  it("brings the person back to the same page, query included", () => {
    const url = new URL(accountGateUrl("/app/new", "?mode=khutbah", false), "https://x.test");
    expect(url.pathname).toBe("/signup");
    expect(safeAppPath(url.searchParams.get("next"))).toBe("/app/new?mode=khutbah");
    expect(accountGateUrl("/app/notes", "", true)).toMatch(/^\/login\?/);
  });
});
