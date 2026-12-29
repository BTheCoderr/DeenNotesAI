import { beforeEach, describe, expect, it, vi } from "vitest";

const disk = vi.hoisted(() => ({
  base: "file:///one/Documents/",
  files: new Map<string, string>(),
  download: null as null | ((url: string, to: string) => Promise<unknown>),
  skip: false,
}));

vi.mock("expo-file-system/legacy", () => ({
  get documentDirectory() {
    return disk.base;
  },
  EncodingType: { UTF8: "utf8" },
  getInfoAsync: async (uri: string) =>
    disk.files.has(uri) ? { exists: true, size: disk.files.get(uri)!.length } : { exists: [...disk.files.keys()].some((k) => k.startsWith(`${uri}/`)) },
  makeDirectoryAsync: async () => {},
  readAsStringAsync: async (uri: string) => {
    const text = disk.files.get(uri) ?? "";
    await new Promise((r) => setTimeout(r, 1));
    return text;
  },
  writeAsStringAsync: async (uri: string, text: string) => {
    await new Promise((r) => setTimeout(r, 1));
    disk.files.set(uri, text);
  },
  deleteAsync: async (uri: string) => {
    for (const key of [...disk.files.keys()]) if (key === uri || key.startsWith(`${uri}/`)) disk.files.delete(key);
  },
  moveAsync: async ({ from, to }: { from: string; to: string }) => {
    disk.files.set(to, disk.files.get(from)!);
    disk.files.delete(from);
  },
  downloadAsync: (url: string, to: string) => disk.download!(url, to),
}));
vi.mock("../network-wifi", () => ({ preferSkipMobileDownload: async () => ({ skip: disk.skip }) }));
vi.mock("../../api/quran", () => ({
  fetchVerseAudio: async (surah: number, ayah: number, reciterId: string) => ({ audioUrl: `https://audio.test/${reciterId}/${surah}_${ayah}.mp3`, format: "mp3" }),
}));

import { cacheVerseAudioIfNeeded, clearSavedRecitation, discardCachedAudio, getAudioCacheRow, prefetchAyahWindow, savedRecitation } from "./audio-cache";
import { verseAudioDiskKey } from "./audio-cache-keys";

const save = (ayah: number, reciterId = "7", maxCacheMb = 200) => cacheVerseAudioIfNeeded({ reciterId, surah: 94, ayah, maxCacheMb });
const good = async (url: string, to: string) => {
  await new Promise((r) => setTimeout(r, 2));
  disk.files.set(to, `audio of ${url}`);
  return { uri: to, status: 200, headers: { "Content-Length": String(`audio of ${url}`.length) } };
};

beforeEach(() => {
  disk.base = "file:///one/Documents/";
  disk.files.clear();
  disk.download = good;
  disk.skip = false;
});

describe("saving an ayah", () => {
  it("keeps each reciter's recording apart", async () => {
    expect(verseAudioDiskKey("7", 2, 255)).not.toBe(verseAudioDiskKey("3", 2, 255));
    await save(5, "7");
    expect(await getAudioCacheRow("3", 94, 5)).toBeNull();
    const row = await getAudioCacheRow("7", 94, 5);
    expect(disk.files.get(row!.localUri!)).toContain("/7/94_5");
  });

  it("does not lose entries when a whole window downloads at once", async () => {
    await prefetchAyahWindow("7", 94, [1, 2, 3, 4, 5, 6, 7, 8], { maxCacheMb: 200 });
    await vi.waitFor(async () => expect((await savedRecitation()).ayahs).toBe(8), { timeout: 2000 });
  });

  it.each([
    ["the connection drops", async (_: string, to: string) => { disk.files.set(to, "half"); throw new Error("network"); }],
    ["the file is cut short", async (_: string, to: string) => { disk.files.set(to, "half"); return { status: 200, headers: { "content-length": "900" } }; }],
    ["the file is empty", async (_: string, to: string) => { disk.files.set(to, ""); return { status: 200, headers: {} }; }],
    ["the recording does not exist", async (_: string, to: string) => { disk.files.set(to, "Not found"); return { status: 404, headers: {} }; }],
    ["a sign-in page comes back", async (_: string, to: string) => { disk.files.set(to, "<html>"); return { status: 200, headers: { "Content-Type": "text/html" } }; }],
  ])("keeps nothing when %s, and works next time", async (_, download) => {
    disk.download = download;
    expect((await save(5)).ok).toBe(false);
    expect((await getAudioCacheRow("7", 94, 5))?.status).toBe("failed");
    expect([...disk.files.keys()].filter((k) => /\.(mp3|part)$/.test(k))).toEqual([]);
    disk.download = good;
    expect((await save(5)).ok).toBe(true);
    expect((await getAudioCacheRow("7", 94, 5))?.status).toBe("ready");
  });

  it("downloads again when the file has gone missing", async () => {
    const { localUri } = await save(5);
    disk.files.delete(localUri!);
    expect(await getAudioCacheRow("7", 94, 5)).toBeNull();
    expect((await save(5)).ok).toBe(true);
    expect(disk.files.has(localUri!)).toBe(true);
  });

  it("finds saved audio after iOS moves the app's folder", async () => {
    await save(5);
    const moved = new Map([...disk.files].map(([k, v]) => [k.replace("/one/", "/two/"), v]));
    disk.files.clear();
    moved.forEach((v, k) => disk.files.set(k, v));
    disk.base = "file:///two/Documents/";
    expect((await getAudioCacheRow("7", 94, 5))?.localUri).toContain("file:///two/");
  });

  it("respects Wi-Fi only, discards one ayah and clears all", async () => {
    disk.skip = true;
    expect(await save(1)).toMatchObject({ ok: false, skippedWifi: true });
    disk.skip = false;
    await save(1);
    await save(2);
    await discardCachedAudio("7", 94, 1);
    expect((await savedRecitation()).ayahs).toBe(1);
    await clearSavedRecitation();
    expect((await savedRecitation()).ayahs).toBe(0);
  });
});
