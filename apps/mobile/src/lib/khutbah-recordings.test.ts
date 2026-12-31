import { beforeEach, describe, expect, it, vi } from "vitest";
import { recordingIndex } from "@shared/device-library";

const store = vi.hoisted(() => new Map<string, string>());
const files = vi.hoisted(() => new Map<string, number>());
const account = vi.hoisted(() => ({ id: "me" as string | null, notes: new Set<string>(), failWrites: false }));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getAllKeys: async () => [...store.keys()],
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      if (account.failWrites && key.startsWith("deennotes.recordings")) throw new Error("full");
      store.set(key, value);
    },
    removeItem: async (key: string) => void store.delete(key),
  },
}));
vi.mock("react-native", () => ({ Alert: { alert: vi.fn() } }));
vi.mock("expo-file-system/legacy", () => ({
  cacheDirectory: "file:///cache/",
  documentDirectory: "file:///docs/",
  getInfoAsync: async (uri: string) => (files.has(uri) ? { exists: true, size: files.get(uri) } : { exists: [...files.keys()].some((it) => it.startsWith(`${uri}/`)) }),
  makeDirectoryAsync: async () => {},
  readDirectoryAsync: async (dir: string) => [...files.keys()].filter((it) => it.startsWith(`${dir}/`)).map((it) => it.slice(dir.length + 1)),
  copyAsync: async ({ from, to }: { from: string; to: string }) => {
    if (!files.has(from)) throw new Error("missing");
    files.set(to, files.get(from)!);
  },
  deleteAsync: async (uri: string) => void files.delete(uri),
}));
vi.mock("./supabase", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: account.id ? { user: { id: account.id } } : null } }) },
    from: () => {
      const asked: Record<string, string> = {};
      const query = {
        select: () => query,
        eq: (column: string, value: string) => { asked[column] = value; return query; },
        maybeSingle: async () => ({ data: account.notes.has(`${asked.user_id}:${asked.id}`) ? { id: asked.id } : null, error: null }),
      };
      return query;
    },
  },
}));

import { filePendingRecordings, keepPending, pendingFrom, readPending, removeOwnedPending, sweepTemporaryRecordings } from "./khutbah-pending";
import {
  claimOlderRecordings, commitKhutbahRecording, deleteKhutbahRecording, findOlderRecordings, linkKhutbahRecordingToReflection, listKhutbahRecordings,
  permanentRecordingUri, RECORDINGS_KEY, removeOwnedRecordings, saveRecordingDetails,
} from "./khutbah-recordings-storage";
import { setKhutbahRecordingActive } from "./mobile-audio-coordinator";

const row = (id: string, more: object = {}) => ({ schemaVersion: 1, id, fileUri: "file:///old/x.m4a", durationMillis: 9000, createdAt: "2026-12-25T18:00:00Z", source: "record_khutbah_session", ...more });
const mine = recordingIndex("me");
const TEMP = "file:///cache/ExpoAudio/recording-1.m4a";
const about = { durationMillis: 9000, markersMs: [1000], markerNotes: { 1000: "Gratitude" }, title: "Friday" };

beforeEach(() => {
  store.clear();
  files.clear();
  account.id = "me";
  account.notes.clear();
  account.failWrites = false;
  setKhutbahRecordingActive(false);
});

describe("a recordings list with a row that cannot be read", () => {
  const damaged = JSON.stringify([row("kb_a_1"), { id: 7 }]);

  it("still saves, renames, links and deletes, and keeps the original aside", async () => {
    store.set(mine, damaged);
    files.set(TEMP, 10);
    const saved = await commitKhutbahRecording({ owner: "me", tempFileUri: TEMP, durationMillis: 9000 });
    expect(store.get(`${mine}:damaged`)).toBe(damaged);
    await saveRecordingDetails("kb_a_1", { title: "Named" }, "me");
    await linkKhutbahRecordingToReflection("kb_a_1", "note", "me");
    expect((await listKhutbahRecordings("me")).find((it) => it.id === "kb_a_1")).toMatchObject({ title: "Named", linkedReflectionId: "note" });
    await deleteKhutbahRecording(saved.id, "me");
    expect((await listKhutbahRecordings("me")).map((it) => it.id)).toEqual(["kb_a_1"]);
  });

  it("deletes the audio of set-aside rows with the account", async () => {
    store.set(mine, "[]");
    store.set(`${mine}:damaged`, damaged);
    store.set(recordingIndex("other"), JSON.stringify([row("kb_b_2")]));
    files.set(permanentRecordingUri("kb_a_1"), 1);
    files.set(permanentRecordingUri("kb_b_2"), 1);
    await removeOwnedRecordings("me");
    expect([...files.keys()]).toEqual([permanentRecordingUri("kb_b_2")]);
    expect([...store.keys()]).toEqual([recordingIndex("other")]);
  });
});

it("does not lose a change when two happen at once", async () => {
  store.set(mine, JSON.stringify([row("kb_a_1"), row("kb_b_2")]));
  await Promise.all([saveRecordingDetails("kb_a_1", { title: "One" }, "me"), linkKhutbahRecordingToReflection("kb_b_2", "note", "me"), saveRecordingDetails("kb_a_1", { note: "Two" }, "me")]);
  const list = await listKhutbahRecordings("me");
  expect(list.find((it) => it.id === "kb_a_1")).toMatchObject({ title: "One", note: "Two" });
  expect(list.find((it) => it.id === "kb_b_2")?.linkedReflectionId).toBe("note");
});

describe("a recording that was not filed", () => {
  it("is filed later with its markers, once", async () => {
    files.set(TEMP, 10);
    const pending = pendingFrom(TEMP, about)!;
    await keepPending("me", pending);
    expect(await Promise.all([filePendingRecordings("me"), filePendingRecordings("me")])).toEqual([1, 0]);
    expect(await listKhutbahRecordings("me")).toMatchObject([{ id: pending.id, title: "Friday", markersMs: [1000], markerNotes: { 1000: "Gratitude" } }]);
    expect(files.has(permanentRecordingUri(pending.id))).toBe(true);
    expect(await readPending("me")).toEqual([]);
  });

  it("stays when filing fails, and is found after an update moved the cache folder", async () => {
    expect(pendingFrom("file:///private/var/OLD-ID/Caches/ExpoAudio/recording-1.m4a", about)?.file).toBe("ExpoAudio/recording-1.m4a");
    files.set(TEMP, 10);
    await keepPending("me", pendingFrom(TEMP, about)!);
    account.failWrites = true;
    expect(await filePendingRecordings("me")).toBe(0);
    expect(files.has(TEMP)).toBe(true);
    account.failWrites = false;
    expect(await filePendingRecordings("me")).toBe(1);
  });

  it("is never filed under another account", async () => {
    files.set(TEMP, 10);
    await keepPending("me", pendingFrom(TEMP, about)!);
    account.id = "other";
    expect(await filePendingRecordings("other")).toBe(0);
    expect(await filePendingRecordings("me")).toBe(0);
    expect(await readPending("me")).toHaveLength(1);
    await removeOwnedPending("me");
    expect(files.has(TEMP)).toBe(false);
  });

  it("survives the cleanup of forgotten capture files, which waits while recording", async () => {
    files.set(TEMP, 10);
    files.set("file:///cache/ExpoAudio/recording-2.m4a", 10);
    files.set("file:///cache/ExpoAudio/other.m4a", 10);
    await keepPending("me", pendingFrom(TEMP, about)!);
    setKhutbahRecordingActive(true);
    await sweepTemporaryRecordings();
    expect(files.size).toBe(3);
    setKhutbahRecordingActive(false);
    await sweepTemporaryRecordings();
    expect([...files.keys()]).toEqual([TEMP, "file:///cache/ExpoAudio/other.m4a"]);
  });
});

describe("recordings from before they belonged to an account", () => {
  const ours = "00000000-0000-4000-8000-000000000001";
  const theirs = "00000000-0000-4000-8000-000000000002";
  beforeEach(() => {
    store.set(RECORDINGS_KEY, JSON.stringify([row("kb_a_1", { linkedReflectionId: ours }), row("kb_b_2", { linkedReflectionId: theirs }), row("kb_c_3")]));
    account.notes.add(`me:${ours}`);
    account.notes.add(`other:${theirs}`);
  });

  it("adds only what the server confirms, and gives numbers for the rest", async () => {
    expect(await findOlderRecordings("me")).toEqual({ added: 1, unclaimed: 1, elsewhere: 1 });
    expect((await listKhutbahRecordings("me")).map((it) => it.id)).toEqual(["kb_a_1"]);
  });

  it("lets a guest claim unlinked ones and never another account's", async () => {
    account.id = null;
    expect(await findOlderRecordings(null)).toEqual({ added: 0, unclaimed: 1, elsewhere: 2 });
    expect(await claimOlderRecordings(null)).toBe(1);
    expect((await listKhutbahRecordings(null)).map((it) => it.id)).toEqual(["kb_c_3"]);
    expect(JSON.parse(store.get(RECORDINGS_KEY)!).map((it: { id: string }) => it.id)).toEqual(["kb_a_1", "kb_b_2"]);
  });
});
