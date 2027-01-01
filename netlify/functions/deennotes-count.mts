import { randomUUID } from "node:crypto";
import type { Config } from "@netlify/functions";
import { PostHog } from "posthog-node";

import { validateProductMetric } from "../../src/shared/product-analytics";

// Keep requests separate from the account API. Nothing from the incoming headers reaches PostHog.
export const config: Config = {
  method: "POST",
  rateLimit: { action: "rate_limit", aggregateBy: ["ip"], windowSize: 60, windowLimit: 60 },
};

let client: PostHog | undefined;

export default async function count(request: Request): Promise<Response> {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return new Response(null, { status: 415 });
  }
  if (Number(request.headers.get("content-length")) > 160) return new Response(null, { status: 413 });
  const text = await request.text().catch(() => "");
  if (text.length > 160) return new Response(null, { status: 413 });

  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!input || typeof input !== "object" || !("metric" in input) ||
      Object.keys(input).some((key) => key !== "metric" && key !== "dimension")) {
    return new Response(null, { status: 400 });
  }
  const safe = validateProductMetric(input.metric, "dimension" in input ? input.dimension : undefined);
  if (!safe) return new Response(null, { status: 400 });

  const token = Netlify.env.get("DEENNOTES_POSTHOG_PROJECT_TOKEN")?.trim();
  const host = Netlify.env.get("DEENNOTES_POSTHOG_HOST")?.trim();
  if (!token || !/^phc_[a-zA-Z0-9_-]+$/.test(token) || !host || !/^https:\/\/(us|eu)\.i\.posthog\.com\/?$/.test(host)) {
    return new Response(null, { status: 503 });
  }

  try {
    client ??= new PostHog(token, { host, disableGeoip: true, requestTimeout: 3000, captureMaxRetries: 0 });
    // A fresh ID for each count prevents joins across events, even within one visit.
    await client.captureImmediate({
      distinctId: randomUUID(),
      event: `deennotes_${safe.metric}`,
      options: { process_person_profile: false },
      properties: {
        $app_namespace: "io.deennotes.app",
        $app_name: "DeenNotes",
        ...(safe.dimension === undefined ? {} : { dimension: safe.dimension }),
      },
    });
    return new Response(null, { status: 204 });
  } catch {
    // No retries, request logging, raw provider errors or fallback to another vendor.
    return new Response(null, { status: 502 });
  }
}
