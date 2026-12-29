import { describe, expect, it } from "vitest";
import { placeStep } from "./place-step";

/** A pretend list whose rows above the target grow as they are measured. */
function open(growth: number[], start: number) {
  let offset = 0;
  let settled = 0;
  let top = start;
  for (let attempts = 1; attempts <= 70; attempts++) {
    const step = placeStep({ rowTop: attempts < 3 ? null : top - offset, offset, settled, attempts });
    settled = step.settled;
    if (step.done) return { landed: top - offset, attempts };
    if (step.offset != null) offset = step.offset;
    top += growth.shift() ?? 0;
  }
  throw new Error("never finished");
}

describe("placeStep", () => {
  it("ends with the ayah at the top even when rows above change size", () => {
    expect(open([0, 0, 0, 900, 0, 0, 1400, 0, 0], 5000).landed).toBe(8);
  });
  it("gives up quietly when the ayah cannot be reached", () => {
    expect(placeStep({ rowTop: 400, offset: 900, settled: 0, attempts: 61 })).toMatchObject({ done: true, offset: null });
  });
});
