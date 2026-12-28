import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  isKhutbahRecordingActive,
  pauseQuranForKhutbahRecording,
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
});