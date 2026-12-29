import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ row: null as unknown, fetch: vi.fn(), discard: vi.fn(async () => {}) }));
vi.mock("../../api/quran", () => ({ fetchVerseAudio: m.fetch }));
vi.mock("./audio-cache", () => ({ getAudioCacheRow: async () => m.row, discardCachedAudio: m.discard }));

import { startRecitation } from "./start-recitation";

const run = (play: (uri: string) => Promise<boolean>, stillWanted = () => true) =>
  startRecitation({ reciterId: "7", surah: 94, ayah: 5, play, stillWanted });

describe("startRecitation", () => {
  beforeEach(() => {
    vi.useRealTimers();
    m.row = null;
    m.discard.mockClear();
    m.fetch.mockReset().mockResolvedValue({ audioUrl: "https://audio/94_5.mp3" });
  });

  it("plays the saved copy without asking the network", async () => {
    m.row = { status: "ready", localUri: "file:///a.mp3" };
    const play = vi.fn(async () => true);
    expect(await run(play)).toBe(true);
    expect(play.mock.calls).toEqual([["file:///a.mp3"]]);
    expect(m.fetch).not.toHaveBeenCalled();
  });

  it("streams when the saved copy will not play, and forgets it", async () => {
    m.row = { status: "ready", localUri: "file:///bad.mp3" };
    const play = vi.fn(async (uri: string) => {
      if (uri.startsWith("file:")) throw new Error("bad file");
      return true;
    });
    expect(await run(play)).toBe(true);
    expect(m.discard).toHaveBeenCalledWith("7", 94, 5);
    expect(play).toHaveBeenLastCalledWith("https://audio/94_5.mp3");
  });

  it("tries a stream twice, then reports the failure", async () => {
    m.fetch.mockRejectedValueOnce(new Error("offline"));
    expect(await run(async () => true)).toBe(true);
    m.fetch.mockReset().mockRejectedValue(new Error("offline"));
    await expect(run(async () => true)).rejects.toThrow("offline");
    expect(m.fetch).toHaveBeenCalledTimes(2);
  });

  it("gives up on a lookup that never answers", async () => {
    vi.useFakeTimers();
    m.fetch.mockReturnValue(new Promise(() => {}));
    const failed = expect(run(async () => true)).rejects.toThrow("timeout");
    await vi.advanceTimersByTimeAsync(40_000);
    await failed;
  });

  it("does nothing more once a newer request took over", async () => {
    let wanted = true;
    m.fetch.mockImplementation(async () => {
      wanted = false;
      return { audioUrl: "x" };
    });
    const play = vi.fn(async () => true);
    expect(await run(play, () => wanted)).toBe(false);
    expect(play).not.toHaveBeenCalled();
  });
});
