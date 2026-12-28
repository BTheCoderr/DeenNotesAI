import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({
  listener: null as null | ((s: Record<string, unknown>) => void),
  player: null as null | Record<string, ReturnType<typeof vi.fn> | unknown>,
}));

vi.mock("expo-audio", () => ({
  createAudioPlayer: vi.fn(() => {
    native.player = {
      isLoaded: false,
      playing: false,
      currentTime: 0,
      duration: 0,
      shouldCorrectPitch: false,
      addListener: (_: string, fn: (s: Record<string, unknown>) => void) => {
        native.listener = fn;
        return { remove: vi.fn() };
      },
      play: vi.fn(),
      pause: vi.fn(),
      seekTo: vi.fn(async () => {}),
      setPlaybackRate: vi.fn(),
      remove: vi.fn(),
      release: vi.fn(),
    };
    return native.player;
  }),
}));

import { createManagedPlayer } from "./managed-player";

const emit = (s: Record<string, unknown>) =>
  native.listener?.({
    isLoaded: true,
    playing: false,
    currentTime: 0,
    duration: 10,
    didJustFinish: false,
    error: null,
    ...s,
  });

describe("createManagedPlayer", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("resolves ready once loaded and reports milliseconds", async () => {
    const onStatus = vi.fn();
    const p = createManagedPlayer("file:///a.m4a", { onStatus });
    emit({ isLoaded: false });
    expect(onStatus).not.toHaveBeenCalled();
    emit({ playing: true, currentTime: 1.5 });
    await expect(p.ready).resolves.toBe(true);
    expect(onStatus).toHaveBeenCalledWith({
      positionMs: 1500,
      durationMs: 10000,
      playing: true,
      finished: false,
    });
  });

  it("rejects ready when the source fails to load", async () => {
    const onError = vi.fn();
    const p = createManagedPlayer("https://x/bad.mp3", { onError });
    emit({ isLoaded: false, error: "404" });
    await expect(p.ready).rejects.toThrow("404");
    expect(onError).not.toHaveBeenCalled();
  });

  it("rejects ready when loading times out", async () => {
    const p = createManagedPlayer("https://x/slow.mp3", { loadTimeoutMs: 1000 });
    const result = expect(p.ready).rejects.toThrow("too long");
    vi.advanceTimersByTime(1000);
    await result;
  });

  it("reports errors after load through onError", () => {
    const onError = vi.fn();
    createManagedPlayer("https://x/a.mp3", { onError });
    emit({});
    emit({ error: "lost network" });
    expect(onError).toHaveBeenCalledWith("lost network");
  });

  it("fires onFinish once per playthrough", () => {
    const onFinish = vi.fn();
    const p = createManagedPlayer("file:///a.m4a", { onFinish });
    emit({});
    emit({ didJustFinish: true });
    emit({ didJustFinish: true });
    expect(onFinish).toHaveBeenCalledTimes(1);
    p.play();
    emit({ didJustFinish: true });
    expect(onFinish).toHaveBeenCalledTimes(2);
  });

  it("stops audio on release, settles a pending load and ignores late events", async () => {
    const onStatus = vi.fn();
    const p = createManagedPlayer("https://x/a.mp3", { onStatus });
    p.release();
    p.release();
    await expect(p.ready).resolves.toBe(false);
    emit({ playing: true });
    expect(onStatus).not.toHaveBeenCalled();
    expect(native.player?.pause).toHaveBeenCalledTimes(1);
    expect(native.player?.release).toHaveBeenCalledTimes(1);
    expect(p.snapshot()).toBeNull();
  });
});
