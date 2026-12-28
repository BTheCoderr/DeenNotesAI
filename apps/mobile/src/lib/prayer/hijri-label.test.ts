import { describe, expect, it } from "vitest";

import { formatHijriLabel } from "./hijri-label";

describe("formatHijriLabel", () => {
  it("uses the day once when AlAdhan sends DD-MM-YYYY", () => {
    expect(formatHijriLabel("18-07-1448", "Rajab", "1448")).toBe("18 Rajab 1448");
  });

  it("keeps a bare day", () => {
    expect(formatHijriLabel("18", "Rajab", "1448")).toBe("18 Rajab 1448");
  });
});
