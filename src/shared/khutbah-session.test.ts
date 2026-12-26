import { expect, it } from "vitest";
import { recordingMarkers, meterLevel } from "./khutbah-session";

it("restores sorted unique markers within the finalized recording", () => {
  expect(recordingMarkers([500, 0, 500, -1, 1000, "7", 4.5, NaN], 1000)).toEqual([0, 500]);
  expect(recordingMarkers(undefined, 1000)).toEqual([]);
  expect(recordingMarkers([0], 0)).toEqual([]);
});
it("does not invent microphone readings", () => {
  expect([undefined, NaN, -100, -30, 0, 4].map(meterLevel)).toEqual([null, null, 0, 0.5, 1, 1]);
});
