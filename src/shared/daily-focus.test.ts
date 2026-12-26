import { describe, expect, it } from "vitest";
import { DAILY_FOCUS_IDS, DAILY_FOCUS_COPY, normalizeDailyFocus, DEFAULT_DAILY_FOCUS } from "./daily-focus";

describe("daily focus preferences", () => {
  it("defaults to no selected religious routine", () => {
    expect(normalizeDailyFocus(null)).toEqual(DEFAULT_DAILY_FOCUS);
    expect(normalizeDailyFocus({ version: 2, focus: "quran", preparingForRamadan: true })).toEqual(DEFAULT_DAILY_FOCUS);
  });
  it("preserves only explicitly supported choices", () => {
    for (const focus of DAILY_FOCUS_IDS) {
      expect(normalizeDailyFocus({ version: 1, focus, preparingForRamadan: true, note: "private" })).toEqual({ version: 1, focus, preparingForRamadan: true });
      expect(DAILY_FOCUS_COPY[focus].action).toBeTruthy();
    }
    expect(normalizeDailyFocus({ version: 1, focus: "unknown", preparingForRamadan: "true" })).toEqual(DEFAULT_DAILY_FOCUS);
  });
  it("supports pausing a focus while retaining the optional preparation setting", () => {
    expect(normalizeDailyFocus({ version: 1, focus: null, preparingForRamadan: true })).toEqual({ version: 1, focus: null, preparingForRamadan: true });
  });
});
