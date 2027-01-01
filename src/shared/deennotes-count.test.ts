import { gunzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import count from "../../netlify/functions/deennotes-count.mts";

const vars: Record<string, string> = {};
const bodies: Array<{ event: string; uuid: string; distinct_id: string; properties: Record<string, unknown>; options: unknown }> = [];
const wire = vi.fn(async (_url: string, init: RequestInit) => {
  const bytes = Buffer.from(init.body as Uint8Array);
  const json = (bytes[0] === 31 ? gunzipSync(bytes) : bytes).toString();
  const payload = JSON.parse(json);
  bodies.push(...payload.batch);
  return Response.json({ results: { [payload.batch[0].uuid]: { result: "ok" } } });
});

function request(data: unknown) {
  return new Request("https://example.invalid/.netlify/functions/deennotes-count", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer private",
      Cookie: "session=private",
      "X-Forwarded-For": "192.0.2.9",
      "User-Agent": "private",
    },
    body: JSON.stringify(data),
  });
}

beforeEach(() => {
  bodies.length = 0;
  wire.mockClear();
  vars.DEENNOTES_POSTHOG_PROJECT_TOKEN = "phc_test_only";
  vars.DEENNOTES_POSTHOG_HOST = "https://us.i.posthog.com";
  vi.stubGlobal("Netlify", { env: { get: (key: string) => vars[key] } });
  vi.stubGlobal("fetch", wire);
});
afterEach(() => vi.unstubAllGlobals());

describe("DeenNotes count relay", () => {
  it("checks the real SDK payload without sending any network requests", async () => {
    for (let i = 0; i < 2; i++) {
      expect((await count(request({ metric: "daily_open", dimension: "0" }))).status).toBe(204);
    }
    expect(wire).toHaveBeenCalledTimes(2);
    expect(bodies).toHaveLength(2);
    expect(bodies[0].distinct_id).not.toBe(bodies[1].distinct_id);
    for (const row of bodies) {
      expect(row.event).toBe("deennotes_daily_open");
      expect(row.options).toEqual({ process_person_profile: false });
      expect(row.properties).toEqual({
        $app_namespace: "io.deennotes.app", $app_name: "DeenNotes", dimension: "0",
        $geoip_disable: true, $is_server: true, $lib: "posthog-node", $lib_version: expect.any(String),
      });
      expect(row).not.toHaveProperty("session_id");
      expect(JSON.stringify(row)).not.toMatch(/private|192\.0\.2\.9/);
    }
    for (const [url, options] of wire.mock.calls) {
      expect(String(url)).toBe("https://us.i.posthog.com/i/v1/analytics/events");
      const headers = new Headers(options.headers);
      expect(headers.has("cookie")).toBe(false);
      expect(headers.has("x-forwarded-for")).toBe(false);
      expect(headers.get("authorization")).toBe("Bearer phc_test_only");
      expect(headers.get("user-agent")).not.toBe("private");
    }
  });

  it("rejects extra fields, fabricated events, content and invalid dimensions before capture", async () => {
    for (const data of [null, {}, { metric: "quran_listen_start" }, { metric: "$identify" },
      { metric: "journey_started", slug: "private" }, { metric: "activated", properties: { account: "private" } },
      { metric: "journey_completed", dimension: "private" }, { metric: "daily_open", dimension: "31" }]) {
      expect((await count(request(data))).status).toBe(400);
    }
    expect((await count(request({ metric: "x".repeat(200) }))).status).toBe(413);
    expect((await count(new Request("https://example.invalid"))).status).toBe(405);
    expect((await count(new Request("https://example.invalid", { method: "POST", body: "private" }))).status).toBe(415);
    expect(wire).not.toHaveBeenCalled();
  });

  it("does not send if configuration is missing or invalid", async () => {
    vars.DEENNOTES_POSTHOG_HOST = "https://us.i.posthog.com.example.invalid";
    expect((await count(request({ metric: "activated" }))).status).toBe(503);
    vars.DEENNOTES_POSTHOG_HOST = "https://us.i.posthog.com";
    delete vars.DEENNOTES_POSTHOG_PROJECT_TOKEN;
    expect((await count(request({ metric: "activated" }))).status).toBe(503);
    expect(wire).not.toHaveBeenCalled();
  });
});
