import { describe, expect, it } from "vitest";
import { emptyPreparation, normalizePreparation, togglePreparationArea } from "./ramadan-preparation";
describe("Ramadan preparation plan", () => {
  it("does not select an intention on behalf of the user", () => {
    expect(normalizePreparation(null)).toEqual(emptyPreparation());
    expect(normalizePreparation({ version: 2, readingMinutes: 5, areas: ["quran"] })).toEqual(emptyPreparation());
  });
  it("keeps only supported values and deduplicates areas", () => {
    expect(normalizePreparation({ version: 1, readingMinutes: 10, readingWindow: "flexible", areas: ["salah", "quran", "quran", "unknown"], note: "private" })).toEqual({ version: 1, readingMinutes: 10, readingWindow: "flexible", areas: ["quran", "salah"] });
    expect(normalizePreparation({ version: 1, readingMinutes: "10", readingWindow: "unknown", areas: "quran" })).toEqual(emptyPreparation());
  });
  it("lets selected areas be removed without changing the other preferences", () => {
    const plan = normalizePreparation({ version: 1, readingMinutes: 15, readingWindow: "evening", areas: ["reflection"] });
    const added = togglePreparationArea(plan, "quran");
    expect(added.areas).toEqual(["quran", "reflection"]);
    expect(togglePreparationArea(added, "quran")).toEqual(plan);
    expect(plan.areas).toEqual(["reflection"]);
  });
});
