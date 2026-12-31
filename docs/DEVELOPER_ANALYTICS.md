# Developer analytics

`/developer/analytics` on the website. It is not in the iPhone app and nothing links to it.

## Opening it
1. Put your Supabase account id (not your email) in `DEVELOPER_ADMIN_USER_IDS` on the server.
2. Sign in on the website, then open `/developer/analytics`.

Everyone else, signed in or not, gets the ordinary "not found" page. An empty list lets nobody in.

## Where numbers come from
| Source | Holds | Connected with |
| --- | --- | --- |
| Sentry | Optional app counts, crashes and errors | `SENTRY_READ_TOKEN` (org:read), `SENTRY_ORG`, `SENTRY_PROJECT_ID` |
| RevenueCat | Subscriptions and revenue | `REVENUECAT_METRICS_KEY` (v2, `charts_metrics:overview:read` only), `REVENUECAT_PROJECT_ID` |
| App Store Connect | Impressions, page views, downloads, event results | Daily CSV files, read in the browser and never uploaded |

All keys stay on the server. A source without a key says so. No missing number is shown as zero.

## What the counts mean
- They are events, not people. They come only from builds with `EXPO_PUBLIC_PRODUCT_ANALYTICS=true` and a Sentry DSN, and only from people who turned on "Share usage counts". It is off by default.
- Day 1, 7 and 30 openings are not cohort retention. The app sends no identity, so openings on different days cannot be linked.
- Setup counts are far too low, because on a first install nobody has said yes yet.
- App names on the left are the code's names. The brief's `first_value_completed` is the existing `activated`, `paywall_dismissed` is `premium_dismissed`.

## What is never sent
Journey names, themes, days, ayahs, surahs, links, notes, recordings, prayer activity, place and rest mode. The list of allowed counts is closed (`src/shared/product-analytics.ts`) and checked again just before sending.

Error reports are separate from counts. They no longer carry page names, addresses, console lines or user details (`src/shared/scrub-diagnostics.ts`), and page timing is off, because those could name an ayah or a position.

## Event links and event results
`deep_link_success` and `deep_link_failure` count event links that reached a journey or were not ours. Which event it was is never sent. For how each event did, use App Store Connect, App Analytics, In-App Events, or import its file on this page.
