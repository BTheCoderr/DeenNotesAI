import { describe, expect, it } from "vitest";
import { nextLook, placeStep } from "./place-step";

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

describe("reaching a far ayah", () => {
  it("does not give up while the list is still travelling", () => {
    let look = { attempts: 0, looks: 0, from: 0 };
    for (let i = 1; i <= 200; i++) look = nextLook(look, i * 900);
    expect(placeStep({ rowTop: null, offset: 180_000, settled: 0, attempts: look.attempts }).done).toBe(false);
  });
  it("ends when it stands still, and always ends", () => {
    let still = { attempts: 0, looks: 0, from: 500 };
    for (let i = 0; i < 61; i++) still = nextLook(still, 500);
    expect(placeStep({ rowTop: 300, offset: 500, settled: 0, attempts: still.attempts }).done).toBe(true);
    let forever = { attempts: 0, looks: 0, from: 0 };
    for (let i = 1; i <= 401; i++) forever = nextLook(forever, i % 2 ? 0 : 900);
    expect(placeStep({ rowTop: null, offset: 0, settled: 0, attempts: forever.attempts }).done).toBe(true);
  });
});
