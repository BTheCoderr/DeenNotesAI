import { expect, test } from "vitest";
import { prayerRefreshAt } from "./prayer-refresh";
test("refresh once after a boundary and back off on stale timestamps", () => {
  const now = new Date(2026, 2, 1, 12).getTime();
  expect(prayerRefreshAt(now, now + 7200000)).toBe(now + 7201000);
  for (const bad of [null, undefined, now, now - 1, NaN, Infinity])
    expect(prayerRefreshAt(now, bad)).toBe(now + 900000);
  expect(prayerRefreshAt(now, now + 86400000)).toBe(new Date(2026, 2, 2, 0, 0, 1).getTime());
});
