import { describe, expect, it } from "vitest";
import { minutesUntil, normalizeRhythm, rhythmDayKey, toggleRhythm } from "./today-rhythm";
describe("Today routine", () => {
  it("starts unchecked, removes unknown values and duplicate completions", () => {
    expect(normalizeRhythm(null, "2026-12-26")).toEqual({ version: 1, day: "2026-12-26", marked: [] });
    expect(normalizeRhythm({ version: 1, day: "2026-12-26", marked: ["quran", "quran", "bad", "salah"] }, "2026-12-26").marked).toEqual(["quran", "salah"]);
  });
  it("uses the local calendar day and permits undo without historical scoring", () => {
    const day = rhythmDayKey(new Date(2026, 11, 26, 23, 55));
    expect(day).toBe("2026-12-26");
    const marked = toggleRhythm(normalizeRhythm(null, day), "reflection", day);
    expect(marked.marked).toEqual(["reflection"]);
    expect(toggleRhythm(marked, "reflection", day).marked).toEqual([]);
    expect(normalizeRhythm(marked, "2026-12-27").marked).toEqual([]);
    expect(toggleRhythm(marked, "quran", "2026-12-27").marked).toEqual(["quran"]);
  });
  it("does not represent an expired or missing prayer time as a future countdown", () => {
    expect(minutesUntil(60_001, 0)).toBe(2);
    expect(minutesUntil(999, 0)).toBe(1);
    expect(minutesUntil(0, 0)).toBeNull();
    expect(minutesUntil(-1, 0)).toBeNull();
    expect(minutesUntil(null, 0)).toBeNull();
    expect(minutesUntil(NaN, 0)).toBeNull();
  });
});
