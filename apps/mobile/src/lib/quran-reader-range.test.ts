import { describe, expect, it } from "vitest";

import { resolveAyahRangeForReader } from "./quran-reader-range";

describe("resolveAyahRangeForReader", () => {
  it("does not slice when continuing reading", () => {
    expect(
      resolveAyahRangeForReader({
        readingMode: "continueReading",
        ayahStart: 10,
        ayahEnd: null,
      }),
    ).toBeNull();
  });

  it("keeps guided single ayah narrow", () => {
    expect(
      resolveAyahRangeForReader({
        readingMode: "singleAyah",
        ayahStart: 5,
        ayahEnd: null,
      }),
    ).toEqual({ start: 5, end: 5 });
  });
});