import { describe, expect, it } from "vitest";

import { validateProductMetric } from "../../shared/product-analytics";
import { isDeveloperAdmin } from "./access";
import { parseCsv, readAppStoreFile } from "./csv";
import { countLevels, countProductRows, GROUPS, readOverview, valueOf } from "./report";

const ID = "0f9c2a1e-1111-4222-8333-444455556666";

describe("who may open it", () => {
  it("lets in only listed account ids, and nobody when the list is empty", () => {
    expect(isDeveloperAdmin(ID, ` ${ID.toUpperCase()} , other`)).toBe(true);
    for (const list of [undefined, "", ",", "*", "someone@example.com", ID.slice(0, 20)]) expect(isDeveloperAdmin(ID, list)).toBe(false);
    expect(isDeveloperAdmin(null, ID)).toBe(false);
    expect(isDeveloperAdmin("", "")).toBe(false);
  });
});

describe("the numbers", () => {
  const rows = [
    { "tags[metric]": "daily_open", "tags[dimension]": "1", "count()": 4 },
    { metric: "daily_open", dimension: "7", "count()": 2 },
    { "tags[metric]": "journey_started", "tags[dimension]": "", "count()": 3 },
    { "tags[metric]": "journey_started", "tags[dimension]": "7-days-of-quran", "count()": 9 },
    { "tags[metric]": "quran_18_10", "count()": 5 },
  ];
  const ready = { state: "ready" as const, value: countProductRows(rows) };
  const row = (name: string) => GROUPS.flatMap((group) => group.rows).find((item) => item.name === name)!;
  it("adds up only what is on the closed list", () => {
    expect(Object.fromEntries(ready.value)).toEqual({ daily_open: 6, "daily_open:1": 4, "daily_open:7": 2, journey_started: 3 });
    expect(valueOf(row("Day 1 openings"), ready)).toBe(4);
    expect(valueOf(row("Openings, all days"), ready)).toBe(6);
  });
  it("says unavailable, never zero, when a source is missing", () => {
    expect(valueOf(row("Day 1 openings"), { state: "not_connected", needs: ["X"] })).toBeNull();
    expect(valueOf(row("Day 1 openings"), { state: "failed", why: "x" })).toBeNull();
    expect(valueOf(row("App Store impressions"), ready)).toBeNull();
  });
  it("only asks for counts the app can really send", () => {
    for (const item of GROUPS.flatMap((group) => group.rows)) {
      if (item.source !== "sentry" || item.metric!.startsWith("level:")) continue;
      const dimension = item.dimensions?.[0] ?? (item.metric === "daily_open" ? "0" : undefined);
      expect(validateProductMetric(item.metric, dimension), item.name).not.toBeNull();
    }
  });
  it("reads crashes and RevenueCat's overview", () => {
    expect(countLevels([{ level: "fatal", "count()": 2 }, { level: "info", "count()": 9 }]).get("level:fatal")).toBe(2);
    const metric = { id: "mrr", name: "MRR", unit: "$", period: "P0D", value: 12.5, last_updated_at: null };
    expect(readOverview({ currency: "USD", metrics: [metric, { id: "bad" }] }).metrics).toEqual([{ id: "mrr", name: "MRR", value: 12.5, money: true, window: "now", updatedAt: null }]);
    expect(() => readOverview({})).toThrow();
  });
});

describe("App Store files", () => {
  it("adds counts and leaves daily rates alone", () => {
    const file = '\uFEFFName,DeenNotes\r\n\r\nDate,Impressions,"Conversion Rate",Notes\r\n1/11/27,"1,200",3.5%,x\r\n1/12/27,300,4%,y\r\nTotal,1500,,\r\n';
    expect(readAppStoreFile(file)).toEqual({ from: "2027-01-11", to: "2027-01-12", skipped: 1, columns: [{ name: "Impressions", days: 2, total: 1500, range: null }, { name: "Conversion Rate", days: 2, total: null, range: [3.5, 4] }] });
  });
  it("refuses what it cannot read", () => {
    expect(() => readAppStoreFile("a,b\n1,2")).toThrow(/Date column/);
    expect(() => readAppStoreFile("Date,A\n13/45/27,2")).toThrow(/No days/);
    expect(parseCsv('a,"b ""c"", d"\n')).toEqual([["a", 'b "c", d']]);
  });
});
