import { describe, expect, it } from "vitest";

import { dayLabel } from "./day-label";
import { filterEntries, type NoteEntry } from "./entries";

const row = (id: string, kind: NoteEntry["kind"], heading: string, body: string): NoteEntry => ({ id, kind, heading, body, at: 0, href: "/notes/x" });

describe("dayLabel", () => {
  const now = new Date(2026, 11, 28, 9, 0).getTime();
  it("names the day by calendar date, not by hours passed", () => {
    expect(dayLabel(new Date(2026, 11, 28, 0, 5).getTime(), now)).toBe("Today");
    expect(dayLabel(new Date(2026, 11, 27, 23, 55).getTime(), now)).toBe("Yesterday");
    expect(dayLabel(new Date(2026, 11, 24, 12).getTime(), now)).toBe("Thursday");
    expect(dayLabel(new Date(2026, 11, 20, 12).getTime(), now)).toBe("Dec 20");
    expect(dayLabel(new Date(2025, 11, 20, 12).getTime(), now)).toBe("Dec 20, 2025");
  });
  it("stays empty for a date it cannot read", () => {
    expect(dayLabel("not a date", now)).toBe("");
  });
});

describe("filterEntries", () => {
  const all = [row("1", "ayah", "Ash-Sharh 94:5", "Come back on Friday"), row("2", "khutbah", "Friday khutbah", "2 markers"), row("3", "notes", "Note", "Call my mother")];
  it("filters by kind", () => {
    expect(filterEntries(all, "ayah", "").map((r) => r.id)).toEqual(["1"]);
    expect(filterEntries(all, "all", "")).toHaveLength(3);
  });
  it("searches the heading and the words together", () => {
    expect(filterEntries(all, "all", "FRIDAY").map((r) => r.id)).toEqual(["1", "2"]);
    expect(filterEntries(all, "all", "94:5").map((r) => r.id)).toEqual(["1"]);
    expect(filterEntries(all, "notes", "friday")).toEqual([]);
  });
});
