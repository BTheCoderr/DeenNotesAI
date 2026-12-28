import { expect, test } from "vitest";

import { bearingToKaaba, distanceToKaabaKm, qiblaTurn } from "./qibla";

test("New York faces about 58 degrees and is about 10,300 km away", () => {
  expect(Math.round(bearingToKaaba(40.7128, -74.006))).toBe(58);
  const km = distanceToKaabaKm(40.7128, -74.006);
  expect(km).toBeGreaterThan(10_200);
  expect(km).toBeLessThan(10_400);
});

test("the turn takes the short way round, across north too", () => {
  expect(qiblaTurn(58, 20)).toEqual({ facing: false, label: "Turn right 38°" });
  expect(qiblaTurn(10, 350).label).toBe("Turn right 20°");
  expect(qiblaTurn(350, 10).label).toBe("Turn left 20°");
  expect(qiblaTurn(1, 358).facing).toBe(true);
  expect(qiblaTurn(58, 63).facing).toBe(false);
});
