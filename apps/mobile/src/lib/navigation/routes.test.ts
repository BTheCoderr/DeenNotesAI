import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

import * as nav from "../../contracts/nav";

const root = join(__dirname, "../../..");
const files = (dir: string): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.tsx?$/.test(f.name) && !f.name.includes(".test.") ? [join(dir, f.name)] : []));

/** "/quran/[surah]" becomes a pattern that a real address has to match. */
const pages = files("app").filter((f) => !/\/_layout|\+html/.test(f)).map((f) => {
  const path = "/" + relative("app", f).replace(/\.tsx?$/, "").replace(/\([^)]*\)\/?/g, "").replace(/(^|\/)index$/, "");
  return new RegExp(`^${path.replace(/\/$/, "").replace(/\[[^\]]+\]/g, "[^/]+")}/?$`);
});
const exists = (address: string) =>
  pages.some((page) => page.test(address.replace(/\$\{[^}]*\}/g, "x").replace(/\([^)]*\)\/?/g, "").split("?")[0]));

describe("links inside the app", () => {
  it("open a page that exists", () => {
    const missing = [...files("app"), ...files("src")].filter((f) => !f.endsWith("contracts/nav.ts")).flatMap((file) =>
      [...readFileSync(join(root, file), "utf8").matchAll(/(?:router\.(?:push|replace|navigate)\(|href: |fallback=)\s*["'`](\/[^"'`]*)["'`]/g)]
        .filter((m) => !exists(m[1]))
        .map((m) => `${file} ${m[1]}`),
    );
    expect(missing).toEqual([]);
    expect(Object.entries(nav).filter(([k, v]) => k.endsWith("_ROUTE") && typeof v === "string" && !exists(v))).toEqual([]);
  });

  it("take the Ramadan rows on Today to the page with the countdown and the intentions", () => {
    const today = readFileSync(join(root, "src/screens/mihrab/TodayTabScreen.tsx"), "utf8");
    for (const title of ["Ramadan", "Add a personal intention"]) {
      expect(today).toMatch(new RegExp(`title="${title}"[^\\n]*router\\.push\\(RAMADAN_ROUTE\\)`));
    }
    expect(nav.RAMADAN_ROUTE).toBe("/ramadan");
  });
});
