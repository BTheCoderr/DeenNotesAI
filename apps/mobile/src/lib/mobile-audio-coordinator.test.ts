import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  claimPlayback,
  isKhutbahRecordingActive,
  pauseQuranForKhutbahRecording,
  registerPlaybackPause,
  registerQuranPlaybackStop,
  setKhutbahRecordingActive,
} from "./mobile-audio-coordinator";

describe("mobile-audio-coordinator", () => {
  beforeEach(() => {
    setKhutbahRecordingActive(false);
  });

  it("stops quran when khutbah recording starts", async () => {
    const stop = vi.fn(async () => {});
    registerQuranPlaybackStop(stop);
    await pauseQuranForKhutbahRecording();
    expect(stop).toHaveBeenCalled();
  });

  it("tracks khutbah recording flag", () => {
    expect(isKhutbahRecordingActive()).toBe(false);
    setKhutbahRecordingActive(true);
    expect(isKhutbahRecordingActive()).toBe(true);
  });

  it("starting one player pauses the other, never itself", async () => {
    const quran = vi.fn();
    const khutbah = vi.fn();
    const off = [registerPlaybackPause("quran", quran), registerPlaybackPause("khutbah", khutbah)];
    expect(await claimPlayback("khutbah")).toBe(true);
    expect([quran.mock.calls.length, khutbah.mock.calls.length]).toEqual([1, 0]);
    expect(await claimPlayback("quran")).toBe(true);
    expect([quran.mock.calls.length, khutbah.mock.calls.length]).toEqual([1, 1]);
    off.forEach((stop) => stop());
  });

  it("nothing may play while a khutbah is recording", async () => {
    setKhutbahRecordingActive(true);
    expect(await claimPlayback("quran")).toBe(false);
    expect(await claimPlayback("khutbah")).toBe(false);
  });

  it("refuses when a recording begins while the other player is being paused", async () => {
    const off = registerPlaybackPause("khutbah", async () => setKhutbahRecordingActive(true));
    expect(await claimPlayback("quran")).toBe(false);
    off();
  });
});
