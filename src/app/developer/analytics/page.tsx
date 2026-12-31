import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { isDeveloperAdmin } from "@/lib/developer-analytics/access";
import { GROUPS, NOT_MEASURED, valueOf, type SourceState } from "@/lib/developer-analytics/report";
import { revenueCatOverview, sentryCounts } from "@/lib/developer-analytics/sources";
import { createClient } from "@/lib/supabase/server";

import { AppStoreImport } from "./AppStoreImport";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Developer analytics", robots: { index: false, follow: false } };

const PERIODS = [7, 28, 90] as const;

function Status({ name, source }: { name: string; source: SourceState<unknown> }) {
  if (source.state === "ready") return null;
  return (
    <p className="mt-3 text-sm text-muted">
      {source.state === "failed" ? `${name} is unavailable: ${source.why}.` : `${name} is not connected. It needs ${source.needs.join(", ")} on the server.`}
    </p>
  );
}

/** Anyone who is not on the list gets the ordinary "not found" page, signed in or not. Nothing links here. */
export default async function DeveloperAnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!isDeveloperAdmin(data.user?.id, process.env.DEVELOPER_ADMIN_USER_IDS)) notFound();

  const asked = Number((await searchParams).days);
  const days = PERIODS.find((row) => row === asked) ?? 28;
  const [counts, money] = await Promise.all([sentryCounts(days), revenueCatOverview()]);

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="font-display text-3xl font-medium text-accent">Developer analytics</h1>
      <p className="mt-3 text-ink">App counts come only from people who turned on “Share usage counts”. They are events, not people, and always lower than the truth.</p>
      <nav aria-label="Period" className="mt-4 flex gap-5 text-sm">
        {PERIODS.map((row) => (
          <Link key={row} href={`/developer/analytics?days=${row}`} aria-current={row === days ? "page" : undefined} className={row === days ? "font-semibold text-accent underline" : "text-accent"}>
            Last {row} days
          </Link>
        ))}
      </nav>
      <Status name="Sentry" source={counts} />

      {GROUPS.map((group) => (
        <section key={group.title} className="mt-10">
          <h2 className="font-display text-2xl text-accent">{group.title}</h2>
          <dl className="mt-2">
            {group.rows.map((row) => {
              const value = valueOf(row, counts);
              return (
                <div key={row.name} className="flex justify-between gap-6 border-t border-line py-3">
                  <div>
                    <dt className="font-medium text-ink">{row.name}</dt>
                    <dd className="text-sm text-muted">{row.means}</dd>
                  </div>
                  <dd className="shrink-0 text-right tabular-nums text-ink">{value === null ? (row.source === "appstore" ? "From your file" : "Unavailable") : value.toLocaleString("en-US")}</dd>
                </div>
              );
            })}
          </dl>
          {group.title === "Acquisition" ? <AppStoreImport /> : null}
          {group.title === "Monetization" ? (
            <div className="mt-6">
              <h3 className="font-medium text-ink">From RevenueCat</h3>
              <Status name="RevenueCat" source={money} />
              {money.state === "ready" ? (
                <dl className="mt-1">
                  {money.value.metrics.map((row) => (
                    <div key={row.id} className="flex justify-between gap-6 border-t border-line py-2">
                      <dt className="text-ink">{row.name} <span className="text-sm text-muted">{row.window}</span></dt>
                      <dd className="tabular-nums">{row.money ? row.value.toLocaleString("en-US", { style: "currency", currency: money.value.currency }) : row.value.toLocaleString("en-US")}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>
          ) : null}
        </section>
      ))}

      <section className="mt-10">
        <h2 className="font-display text-2xl text-accent">Not measured here</h2>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-ink">{NOT_MEASURED.map((row) => <li key={row}>{row}</li>)}</ul>
      </section>
    </main>
  );
}
