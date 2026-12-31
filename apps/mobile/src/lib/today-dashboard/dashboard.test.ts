import { describe, expect, it } from "vitest";

import { arrangeForInterests, DEFAULT_TODAY_DASHBOARD, normalizeTodayDashboard, TODAY_INTERESTS, visibleTodaySections } from "./dashboard";

describe("Today", () => {
  it("leaves a page someone already arranged exactly as they see it now", () => {
    const saved = { version: 1, order: ["greeting", "quickNote", "prayer"], hidden: ["dailyAyah"], focus: null };
    const shown = visibleTodaySections(normalizeTodayDashboard(saved));
    expect(shown.slice(0, 3)).toEqual(["greeting", "quickNote", "prayer"]);
    for (const id of ["friday", "revisit", "journey", "gratitude"] as const) expect(shown).not.toContain(id);
  });
  it("puts what was chosen near the top and changes nothing when nothing was", () => {
    const base = normalizeTodayDashboard(null);
    expect(arrangeForInterests(base, [])).toEqual(base);
    const page = visibleTodaySections(arrangeForInterests(base, ["ramadan", "jummah"]));
    expect(page.slice(0, 4)).toEqual(["greeting", "prayer", "friday", "ramadan"]);
    expect(page).toContain("continueReading");
    expect(new Set(page).size).toBe(page.length);
  });
  it("offers only sections that exist, and resets to the usual page", () => {
    for (const row of TODAY_INTERESTS) for (const id of row.sections) expect(DEFAULT_TODAY_DASHBOARD.order).toContain(id);
    expect(visibleTodaySections(DEFAULT_TODAY_DASHBOARD)).toEqual(["greeting", "prayer", "continueReading", "forToday", "journey"]);
  });
});
