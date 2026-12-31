import { describe, expect, it } from "vitest";

import { columnFor } from "./column";

describe("columnFor", () => {
  it("leaves every iPhone width as it was", () => {
    expect(columnFor(375)).toEqual({ compact: true, rowGutter: 18, gutter: 18, wide: false });
    for (const width of [390, 393, 402, 430, 440]) {
      expect(columnFor(width)).toEqual({ compact: false, rowGutter: 24, gutter: 24, wide: false });
    }
  });

  it("centres a readable column on iPad", () => {
    expect(columnFor(744)).toMatchObject({ gutter: 32, rowGutter: 24, wide: true });
    expect(columnFor(1032)).toMatchObject({ gutter: 176, rowGutter: 24, wide: true });
  });
});
