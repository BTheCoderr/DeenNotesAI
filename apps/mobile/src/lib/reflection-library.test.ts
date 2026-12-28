import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(),
    setItem: vi.fn(),
  },
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  readReflectionLibrary,
  removeLocalReflection,
  writeReflectionLibrary,
} from "./reflection-library";

describe("reflection-library", () => {
  beforeEach(() => {
    vi.mocked(AsyncStorage.getItem).mockReset();
    vi.mocked(AsyncStorage.setItem).mockReset();
  });

  it("removeLocalReflection drops one local row", async () => {
    const rows = [
      {
        id: "a",
        title: "One",
        short_summary: null,
        main_reminder: null,
        note_type: "plain",
        created_at: "2026-01-01T00:00:00.000Z",
        source: "local" as const,
      },
      {
        id: "b",
        title: "Two",
        short_summary: null,
        main_reminder: null,
        note_type: "plain",
        created_at: "2026-01-02T00:00:00.000Z",
        source: "local" as const,
      },
    ];
    vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(rows));
    await removeLocalReflection("a");
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      expect.any(String),
      JSON.stringify(rows.filter((r) => r.id !== "a")),
    );
    vi.mocked(AsyncStorage.getItem).mockResolvedValue(
      JSON.stringify(rows.filter((r) => r.id !== "a")),
    );
    const list = await readReflectionLibrary();
    expect(list.map((r) => r.id)).toEqual(["b"]);
  });
});