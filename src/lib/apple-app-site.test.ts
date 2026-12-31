import { createRequire } from "node:module";
import { afterEach, describe, expect, it, vi } from "vitest";

import { appleAppSite, BUNDLE_ID } from "./apple-app-site";

const require = createRequire(import.meta.url);
const app = require("../../apps/mobile/app.json").expo;
const config = require("../../apps/mobile/app.config.js");

afterEach(() => void vi.unstubAllEnvs());

describe("links from the website into the app", () => {
  it("promise nothing without a real Team ID", () => {
    for (const team of [undefined, "", "TEAMID", "your-team-id"]) expect(appleAppSite(team)).toBeNull();
  });
  it("cover event pages only, for the app's real bundle", () => {
    expect(app.ios.bundleIdentifier).toBe(BUNDLE_ID);
    expect(appleAppSite("ABCDE12345")).toEqual({ applinks: { details: [{ appIDs: ["ABCDE12345.io.deennotes.app"], components: [{ "/": "/events/*", comment: "Journeys" }] }] } });
  });
  it("change nothing in the app's build until they are switched on", () => {
    vi.stubEnv("DEENNOTES_UNIVERSAL_LINKS", "");
    expect(config({ config: app }).ios.associatedDomains).toBeUndefined();
    vi.stubEnv("DEENNOTES_UNIVERSAL_LINKS", "1");
    vi.stubEnv("EXPO_PUBLIC_NEXT_ORIGIN", "https://deennotesai.netlify.app");
    expect(config({ config: app }).ios.associatedDomains).toEqual(["applinks:deennotesai.netlify.app"]);
    expect(config({ config: app }).scheme).toBe("deennotes");
  });
});
