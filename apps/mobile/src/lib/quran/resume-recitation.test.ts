import { describe, expect, it } from "vitest";

import { keepListening, resumePositionMs } from "./resume-recitation";

const last = { reciterId: "7", surahId: 18, ayah: 10, positionMillis: 4200, durationMillis: 14_000, updatedAt: 1 };
const want = { surahId: 18, ayah: 10, reciterId: "7" };

describe("picking up a recitation", () => {
  it("returns to the same moment in the same ayah and voice", () => {
    expect(resumePositionMs(last, want)).toBe(4200);
  });
  it("starts the ayah again for another voice, another ayah or no saved place", () => {
    expect(resumePositionMs(last, { ...want, reciterId: "2" })).toBe(0);
    expect(resumePositionMs(last, { ...want, ayah: 11 })).toBe(0);
    expect(resumePositionMs(null, want)).toBe(0);
  });
  it("starts again when only the last moment was left", () => {
    expect(resumePositionMs({ ...last, positionMillis: 13_500 }, want)).toBe(0);
  });
  it("offers only a real ayah", () => {
    expect(keepListening(last)).toEqual({ surahId: 18, ayah: 10, verseCount: 110 });
    expect(keepListening({ ...last, ayah: 111 })).toBeNull();
    expect(keepListening({ ...last, surahId: 115 })).toBeNull();
    expect(keepListening(null)).toBeNull();
  });
});
