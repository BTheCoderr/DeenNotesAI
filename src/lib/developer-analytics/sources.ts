import "server-only";

import { countLevels, countProductRows, readOverview, type Counts, type SourceState } from "./report";

/** Read-only keys that stay on the server. A missing one is named, never replaced with a made-up number. */
function settings<K extends string>(names: readonly K[]): { ok: true; of: Record<K, string> } | { ok: false; needs: K[] } {
  const of = {} as Record<K, string>;
  const needs = names.filter((name) => !(of[name] = process.env[name]?.trim() ?? ""));
  return needs.length ? { ok: false, needs } : { ok: true, of };
}

async function get(url: URL, token: string): Promise<unknown> {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? "the key was refused" : `it answered with ${response.status}`);
  return response.json();
}

const failed = (error: unknown) => ({ state: "failed" as const, why: error instanceof Error && /^(the key|it answered|answer not)/.test(error.message) ? error.message : "it could not be reached" });

export async function sentryCounts(days: 7 | 28 | 90): Promise<SourceState<Counts>> {
  const env = settings(["SENTRY_READ_TOKEN", "SENTRY_ORG", "SENTRY_PROJECT_ID"] as const);
  if (!env.ok) return { state: "not_connected", needs: env.needs };
  const table = async (fields: string[], query: string) => {
    const base = process.env.SENTRY_REGION === "de" ? "https://de.sentry.io" : "https://sentry.io";
    const url = new URL(`/api/0/organizations/${encodeURIComponent(env.of.SENTRY_ORG)}/events/`, base);
    for (const field of fields) url.searchParams.append("field", field);
    for (const [key, value] of Object.entries({ dataset: "errors", query, statsPeriod: `${days}d`, project: env.of.SENTRY_PROJECT_ID, per_page: "100" })) url.searchParams.set(key, value);
    const { data } = (await get(url, env.of.SENTRY_READ_TOKEN)) as { data?: unknown };
    if (!Array.isArray(data)) throw new Error("answer not understood");
    return data as Record<string, unknown>[];
  };
  try {
    const [product, levels] = await Promise.all([table(["tags[metric]", "tags[dimension]", "count()"], "product_analytics:1"), table(["level", "count()"], "!product_analytics:1")]);
    return { state: "ready", value: new Map([...countProductRows(product), ...countLevels(levels)]) };
  } catch (error) {
    return failed(error);
  }
}

export async function revenueCatOverview(): Promise<SourceState<ReturnType<typeof readOverview>>> {
  const env = settings(["REVENUECAT_METRICS_KEY", "REVENUECAT_PROJECT_ID"] as const);
  if (!env.ok) return { state: "not_connected", needs: env.needs };
  try {
    return { state: "ready", value: readOverview(await get(new URL(`https://api.revenuecat.com/v2/projects/${encodeURIComponent(env.of.REVENUECAT_PROJECT_ID)}/metrics/overview`), env.of.REVENUECAT_METRICS_KEY)) };
  } catch (error) {
    return failed(error);
  }
}
