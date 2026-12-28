import { describe, expect, it } from "vitest";

import { verseAudioDiskKey } from "./audio-cache-keys";

describe("verseAudioDiskKey", () => {
  it("isolates cache rows per reciter", () => {
    const a = verseAudioDiskKey("7", 2, 255);
    const b = verseAudioDiskKey("3", 2, 255);
    expect(a).not.toBe(b);
    expect(a).toContain("7");
    expect(b).toContain("3");
  });
});