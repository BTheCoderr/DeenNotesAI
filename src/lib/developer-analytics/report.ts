import { validateProductMetric } from "../../shared/product-analytics";

/** What a number counts. An event count is never a number of people. */
export type Unit = "events" | "snapshot";
export type Source = "sentry" | "revenuecat" | "appstore";
export type SourceState<T> = { state: "ready"; value: T } | { state: "not_connected"; needs: string[] } | { state: "failed"; why: string };
export type Counts = ReadonlyMap<string, number>;

type Definition = { name: string; source: Source; metric?: string; dimensions?: string[]; means: string };
export type Group = { title: string; rows: Definition[] };

const day = (n: number): Definition => ({
  name: `Day ${n} openings`,
  source: "sentry",
  metric: "daily_open",
  dimensions: [String(n)],
  means: `Phones opened on day ${n} after saying yes to counts, at most once a day each. Not day ${n} retention: nothing links one day to another.`,
});

export const GROUPS: Group[] = [
  {
    title: "Acquisition",
    rows: [
      { name: "App Store impressions", source: "appstore", means: "Times the app was seen in the App Store. Import the file from App Store Connect." },
      { name: "Product page views", source: "appstore", means: "Views of the App Store page." },
      { name: "Downloads", source: "appstore", means: "First-time downloads, or all downloads, whichever the imported file holds." },
      { name: "Conversion rate", source: "appstore", means: "Apple's own daily rate. Daily rates are never added or averaged here." },
      { name: "In-App Event impressions", source: "appstore", means: "Only in the file App Store Connect makes for In-App Events." },
      { name: "Event downloads", source: "appstore", means: "Only in the file App Store Connect makes for In-App Events." },
    ],
  },
  {
    title: "Activation",
    rows: [
      { name: "Setup started", source: "sentry", metric: "onboarding_started", means: "Counts repeat setups. On a first install nobody has said yes to counts yet, so this is far too low." },
      { name: "Setup completed", source: "sentry", metric: "onboarding_completed", means: "Finished with a city chosen. Too low for the same reason." },
      { name: "Setup skipped", source: "sentry", metric: "onboarding_skipped", means: "Finished without a city." },
      { name: "First AI reflection kept", source: "sentry", metric: "activated", means: "At most once for each install. A first note written by hand is not included." },
      { name: "Journeys joined", source: "sentry", metric: "journey_started", means: "Any journey, and any time through it. Which one is never sent." },
    ],
  },
  {
    title: "Retention",
    rows: [
      day(1), day(7), day(30),
      { name: "Openings, all days", source: "sentry", metric: "daily_open", means: "Every consenting phone, at most once a day each. Not a number of people." },
    ],
  },
  {
    title: "Engagement",
    rows: [
      { name: "Journey pages opened", source: "sentry", metric: "journey_viewed", means: "At most once for each opening of the app and each journey." },
      { name: "Journeys resumed", source: "sentry", metric: "journey_resumed", means: "Continued after a pause." },
      { name: "Journeys completed", source: "sentry", metric: "journey_completed", means: "All days kept. Compare with Journeys joined only as a rough guide." },
      { name: "Collections made", source: "sentry", metric: "collection_created", means: "Folders a journey made for someone's reflections." },
      { name: "Reminders turned on", source: "sentry", metric: "reminder_enabled", means: "Journey reminders only. Prayer reminders are never counted." },
      { name: "Shares", source: "sentry", metric: "share_completed", means: "The share menu was used to the end. What was shared is never known." },
    ],
  },
  {
    title: "Monetization",
    rows: [
      { name: "Plus page views", source: "sentry", metric: "paywall_viewed", means: "Times the page was shown to consenting phones." },
      { name: "Plus page closed", source: "sentry", metric: "premium_dismissed", means: "Closed without buying." },
      { name: "Monthly chosen", source: "sentry", metric: "subscription_plan_selected", dimensions: ["monthly"], means: "Taps, not purchases." },
      { name: "Annual chosen", source: "sentry", metric: "subscription_plan_selected", dimensions: ["annual"], means: "Taps, not purchases." },
      { name: "Purchases reported by the app", source: "sentry", metric: "purchase_completed", means: "Only consenting phones. RevenueCat below is the real total." },
    ],
  },
  {
    title: "Technical reliability",
    rows: [
      { name: "Event links that opened", source: "sentry", metric: "deep_link_success", means: "An event link that reached its journey. Which one is never sent." },
      { name: "Event links that failed", source: "sentry", metric: "deep_link_failure", means: "An event link that is not one of ours. The link itself is not kept." },
      { name: "Failed saves", source: "sentry", metric: "storage_failed", means: "A journey could not be saved on the phone." },
      { name: "Crashes", source: "sentry", metric: "level:fatal", means: "Error reports marked fatal, from every phone, with or without counts." },
      { name: "Errors", source: "sentry", metric: "level:error", means: "Handled errors reported by the app." },
    ],
  },
];

/** Things this page cannot know, said plainly instead of shown as zero. */
export const NOT_MEASURED = [
  "Day 1, 7 and 30 cohort retention: App Store Connect shows it for people who share analytics with Apple. Our counts carry no identity, so they cannot.",
  "Returning people: only openings are counted, never who opened.",
  "Purchase conversion and cancellations: see Charts in RevenueCat.",
  "How each event did: open the event in App Store Connect, under App Analytics. Our own counts never say which journey, so they cannot be split.",
  "Navigation failures other than unknown event links.",
];

const cell = (row: Record<string, unknown>, tag: string) => {
  const value = row[`tags[${tag}]`] ?? row[tag];
  return typeof value === "string" && value ? value : undefined;
};

/** Adds up Sentry's table. Anything outside the app's closed list is left out, even if Sentry holds it. */
export function countProductRows(rows: readonly Record<string, unknown>[]): Map<string, number> {
  const out = new Map<string, number>();
  const add = (key: string, n: number) => out.set(key, (out.get(key) ?? 0) + n);
  for (const row of rows) {
    const n = Number(row["count()"]);
    const safe = validateProductMetric(cell(row, "metric"), cell(row, "dimension"));
    if (!safe || !Number.isSafeInteger(n) || n < 0) continue;
    add(safe.metric, n);
    if (safe.dimension) add(`${safe.metric}:${safe.dimension}`, n);
  }
  return out;
}

export function countLevels(rows: readonly Record<string, unknown>[]): Map<string, number> {
  const out = new Map([["level:fatal", 0], ["level:error", 0]]);
  for (const row of rows) {
    const key = `level:${row.level}`;
    const n = Number(row["count()"]);
    if (out.has(key) && Number.isSafeInteger(n)) out.set(key, out.get(key)! + n);
  }
  return out;
}

/** Null means unavailable. Zero is only ever a zero the source gave. */
export function valueOf(row: Definition, counts: SourceState<Counts>): number | null {
  if (row.source !== "sentry" || counts.state !== "ready" || !row.metric) return null;
  return row.dimensions ? row.dimensions.reduce((sum, dimension) => sum + (counts.value.get(`${row.metric}:${dimension}`) ?? 0), 0) : counts.value.get(row.metric) ?? 0;
}

export type OverviewMetric = { id: string; name: string; value: number; money: boolean; window: "now" | "last 28 days"; updatedAt: number | null };
export function readOverview(body: unknown): { currency: string; metrics: OverviewMetric[] } {
  const row = body as { currency?: unknown; metrics?: unknown };
  if (!Array.isArray(row?.metrics)) throw new Error("answer not understood");
  return {
    currency: typeof row.currency === "string" ? row.currency : "USD",
    metrics: row.metrics.flatMap((item: Record<string, unknown>) =>
      typeof item?.id === "string" && typeof item.name === "string" && typeof item.value === "number" && Number.isFinite(item.value)
        ? [{ id: item.id, name: item.name, value: item.value, money: item.unit === "$" && /mrr|revenue|arr/i.test(item.id), window: item.period === "P0D" ? ("now" as const) : ("last 28 days" as const), updatedAt: typeof item.last_updated_at === "number" ? item.last_updated_at : null }]
        : [],
    ),
  };
}
