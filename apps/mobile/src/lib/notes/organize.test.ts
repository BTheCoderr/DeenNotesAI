import { describe, expect, it } from "vitest";
import { searchText } from "@shared/ayah-note";

import { normalize, organize, tagKey } from "./organize";

const row = (heading: string, body: string, at = 0, more: object = {}) => ({ heading, body, at, ...more });
const rows = [
  row("Al-Kahf 18:10", "Ask for mercy #Patience", 20),
  row("Khutbah", "The month of Muḥarram", 10),
  row("Note", "118:100 is a number, not 18:10x", 30),
];
const found = (query: string, list: ReturnType<typeof row>[] = rows) => organize(list, query, "recent").map((r) => r.heading);

/** The checks that came with the Reflect package, kept running here. */
describe("Reflect package checks", () => {
  it("finds an exact ayah and never a longer number that contains it", () => {
    expect(found("18:10", [rows[0], row("Other", "18:100"), row("Another", "118:10")])).toEqual(["Al-Kahf 18:10"]);
    expect(found("١٨:١٠", [rows[0]])).toHaveLength(1);
  });
  it("finds a whole topic, in any case", () => {
    expect(found("#patience")).toEqual(["Al-Kahf 18:10"]);
    expect(found("#pat")).toEqual([]);
  });
  it("needs every word", () => {
    expect(found("mercy ask")).toHaveLength(1);
    expect(found("mercy khutbah")).toHaveLength(0);
  });
  it("ignores accents, apostrophes and hyphens", () => {
    expect(found("muharram")).toEqual(["Khutbah"]);
    expect(found("al kahf")).toEqual(["Al-Kahf 18:10"]);
    expect(normalize("Jumu’ah")).toBe(normalize("jumuah"));
  });
  it("sorts by newest, oldest and title without changing the list it was given", () => {
    const before = [...rows];
    expect(organize(rows, "", "recent").map((r) => r.at)).toEqual([30, 20, 10]);
    expect(organize(rows, "", "oldest").map((r) => r.at)).toEqual([10, 20, 30]);
    expect(organize(rows, "", "title").map((r) => r.heading)).toEqual(["Al-Kahf 18:10", "Khutbah", "Note"]);
    expect(rows).toEqual(before);
  });
});

describe("search", () => {
  it("still finds everything the first version of search found", () => {
    const bodies = ["ٱلرَّحْمَٰنِ ٱلرَّحِيمِ", "إِنَّ مَعَ الْعُسْرِ يُسْرًا", "Call my mother", "Ḥasan said", "It's Friday"];
    const queries = ["الرحمن", "العسر", "ان مع", "mother", "Friday", "hasan", "it's"];
    for (const query of queries) {
      const before = bodies.filter((body) => searchText(body).includes(searchText(query)));
      const now = organize(bodies.map((body) => row("", body)), query, "recent").map((r) => r.body);
      for (const body of before) expect(now).toContain(body);
    }
  });
  it("finds Arabic with or without its marks, and never changes the text itself", () => {
    const body = "إِنَّ مَعَ الْعُسْرِ يُسْرًا";
    const [hit] = organize([row("", body)], "العسر", "recent");
    expect(hit.body).toBe(body);
  });
  it("looks through linked ayahs, topics and the hidden full text", () => {
    const note = row("Note", "short", 1, { verses: ["2:286"], tags: ["Family ties"], search: "marker at the door" });
    expect(found("2:286", [note])).toHaveLength(1);
    expect(found("2:28", [note])).toHaveLength(0);
    for (const query of ["#family-ties", "#family ties", "#familyties"]) expect(found(query, [note])).toHaveLength(1);
    expect(found("#family", [note])).toHaveLength(0);
    expect(found("door", [note])).toHaveLength(1);
  });
  it("keeps pinned things first in every order", () => {
    const list = [row("B", "", 5), row("Z", "", 1, { pinned: true }), row("A", "", 9)];
    for (const order of ["recent", "oldest", "title"] as const) expect(organize(list, "", order)[0].heading).toBe("Z");
  });
  it("treats spellings of one topic as the same", () => {
    expect(new Set(["Family ties", "#family-ties", "familyties"].map(tagKey)).size).toBe(1);
  });
});
