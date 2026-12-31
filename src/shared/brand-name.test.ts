import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(__dirname, "../..");

function textFiles(at: string): string[] {
  return readdirSync(path.join(root, at), { withFileTypes: true }).flatMap((row) => {
    const next = path.join(at, row.name);
    if (row.isDirectory()) return textFiles(next);
    return /\.(tsx?|js|json|svg|html|css)$/.test(row.name) && !/\.test\.ts$/.test(row.name) ? [next] : [];
  });
}

describe("the name people see", () => {
  const app = JSON.parse(readFileSync(path.join(root, "apps/mobile/app.json"), "utf8")).expo;

  it("is DeenNotes everywhere in the app, the website and the logo files", () => {
    const files = ["src", "public", "apps/mobile/src", "apps/mobile/app"].flatMap(textFiles).concat("apps/mobile/app.json", "apps/mobile/app.config.js");
    // "DeenNotes AI Pro" is the RevenueCat entitlement. People never see it, and changing it would take Plus away.
    const old = files.filter((file) => /DeenNotes AI(?! Pro\b)/.test(readFileSync(path.join(root, file), "utf8")));
    expect(old).toEqual([]);
    expect(app.name).toBe("DeenNotes");
  });

  it("leaves every identifier existing customers depend on as it was", () => {
    expect([app.slug, app.scheme, app.ios.bundleIdentifier, app.android.package, app.extra.eas.projectId]).toEqual([
      "deennotes", "deennotes", "io.deennotes.app", "io.deennotes.app", "4f104f67-a7c0-46d1-b5e6-ad0de8df4a6a",
    ]);
    const premium = readFileSync(path.join(root, "apps/mobile/src/contracts/premium.ts"), "utf8");
    expect(premium).toContain('"DeenNotes AI Pro"');
  });
});
