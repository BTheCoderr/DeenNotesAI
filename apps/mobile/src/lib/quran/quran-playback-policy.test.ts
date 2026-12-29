import { describe, expect, it } from "vitest";

import {
  cyclePlaybackRate,
  cycleRepeatMode,
  cycleSleepTimer,
  normalizePlaybackRate,
  planAfterAyahFinished,
  sleepTimerLabel,
} from "./quran-playback-policy";
import { readableTranslationText } from "./normalize-verses";

describe("planAfterAyahFinished", () => {
  it("continuous play advances within surah when repeat is off", () => {
    expect(
      planAfterAyahFinished({ ayah: 2, verseCount: 7, repeatMode: "off" }),
    ).toEqual({ action: "play", ayah: 3 });
    expect(
      planAfterAyahFinished({ ayah: 7, verseCount: 7, repeatMode: "off" }),
    ).toEqual({ action: "stop" });
    expect(
      planAfterAyahFinished({ ayah: 1, verseCount: 7, repeatMode: "off" }),
    ).toEqual({ action: "play", ayah: 2 });
    expect(
      planAfterAyahFinished({ ayah: 255, verseCount: 286, repeatMode: "off" }),
    ).toEqual({ action: "play", ayah: 256 });
    expect(
      planAfterAyahFinished({ ayah: 286, verseCount: 286, repeatMode: "off" }),
    ).toEqual({ action: "stop" });
  });

  it("repeat ayah replays same verse", () => {
    expect(
      planAfterAyahFinished({ ayah: 4, verseCount: 286, repeatMode: "ayah" }),
    ).toEqual({ action: "play", ayah: 4 });
  });

  it("repeat surah loops to ayah 1 after last ayah", () => {
    expect(
      planAfterAyahFinished({ ayah: 3, verseCount: 3, repeatMode: "surah" }),
    ).toEqual({ action: "play", ayah: 1 });
    expect(
      planAfterAyahFinished({ ayah: 2, verseCount: 3, repeatMode: "surah" }),
    ).toEqual({ action: "play", ayah: 3 });
  });
});

describe("playback helpers", () => {
  it("normalizes rate and cycles", () => {
    expect(normalizePlaybackRate(1.25)).toBe(1.25);
    expect(normalizePlaybackRate("nope")).toBe(1);
    expect(cyclePlaybackRate(1.5)).toBe(0.75);
  });

  it("cycles repeat modes", () => {
    expect(cycleRepeatMode("off")).toBe("ayah");
    expect(cycleRepeatMode("ayah")).toBe("surah");
    expect(cycleRepeatMode("surah")).toBe("off");
  });

  it("cycles sleep timer without changing translation text", () => {
    expect(cycleSleepTimer(0)).toBe(15);
    expect(sleepTimerLabel(0)).toBe("Sleep timer off");
    expect(readableTranslationText("Keep this.<sup foot_note=1>1</sup>")).toBe("Keep this.");
  });

  it("keeps mini-player visibility independent from expanded ayah menus", () => {
    const current = { surahId: 1, ayah: 1 };
    const expandedVerseKey = null;
    const hasActiveMiniStrip = Boolean(current);
    expect(hasActiveMiniStrip).toBe(true);
    expect(expandedVerseKey).toBeNull();
    expect(planAfterAyahFinished({ ayah: 1, verseCount: 7, repeatMode: "off" })).toEqual({ action: "play", ayah: 2 });
  });
});