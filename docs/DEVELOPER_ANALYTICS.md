# Developer analytics

`/developer/analytics` on the website. It is not in the iPhone app and nothing links to it.

## Mobile reports in PostHog

Open [DeenNotes mobile usage](https://us.posthog.com/project/241663/dashboard/2586699) for count trends. Each report filters on `$app_namespace = io.deennotes.app`. The relay prefixes each approved name with `deennotes_`. The [Voxa dashboard](https://us.posthog.com/project/241663/dashboard/2586691) uses its own app identifier. The original unfiltered project reports can include both apps.

The DeenNotes dashboard counts events only. Each event has a fresh random ID. Do not use unique users, paths, per person conversion, or retention charts for these events. A phone can contribute one daily open per local day after consent. First saves before consent stay private. First run onboarding normally happens before consent. Use RevenueCat for subscription totals.

### TestFlight check

1. Check that the DeenNotes site has `DEENNOTES_POSTHOG_HOST` and `DEENNOTES_POSTHOG_PROJECT_TOKEN` in the production function environment. The token must be the shared project's public ingestion token. Keep the values out of the repository. Check both providers' usage limits before rollout.
2. After review, publish the privacy page and the `deennotes-count` function together. The function accepts one small JSON body with an approved metric and optional dimension. It drops unknown fields, uses a new ID for each count and disables person profiles and GeoIP. It does not forward phone headers. Netlify enforces a limit of 60 requests per IP each minute.
3. Use the `posthog-testflight` build profile for the device check. This profile inherits the store configuration and uses a separate update channel. The ordinary production profile is unchanged. Confirm the App Store privacy disclosures before any public release.
4. On a fresh install, leave **Share usage counts** off. Open and resume the app. Check that the phone sends no count request. Record the UTC time. Turn sharing on in **Settings → Privacy and AI**. Expect a single `deennotes_daily_open` with dimension `0` in PostHog. Confirm the app identifier, allowlisted fields and absence of a phone IP, account, persistent ID, path or content.
5. Resume twice on the same day. Expect no additional daily open. Turn sharing off and use a journey. Confirm no further count requests. Previously delivered counts remain. Verify the Voxa reports exclude these events. The DeenNotes charts can include consenting testers.

The relay has no durable queue. A successful HTTP response alone does not prove ingestion. Check PostHog Activity. To stop sending, disable the build flag or remove the relay configuration and redeploy the site.

## Opening the developer page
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
- The app column on this page reads Sentry only. It does not fetch PostHog counts. Sentry counts come only from Sentry builds with `EXPO_PUBLIC_PRODUCT_ANALYTICS=true` and a Sentry DSN, and only from people who turned on "Share usage counts". It is off by default.
- Day 1, 7 and 30 openings are not cohort retention. The app sends no identity, so openings on different days cannot be linked.
- Setup counts are far too low, because on a first install nobody has said yes yet.
- App names on the left are the code's names. The brief's `first_value_completed` is the existing `activated`, `paywall_dismissed` is `premium_dismissed`.

## What is never sent
Journey names, themes, days, ayahs, surahs, links, notes, recordings, prayer activity, place and rest mode. The list of allowed counts is closed (`src/shared/product-analytics.ts`) and checked again just before sending.

Error reports are separate from counts. They no longer carry page names, addresses, console lines or user details (`src/shared/scrub-diagnostics.ts`), and page timing is off, because those could name an ayah or a position.

## Event links and event results
`deep_link_success` and `deep_link_failure` count event links that reached a journey or were not ours. Which event it was is never sent. For how each event did, use App Store Connect, App Analytics, In-App Events, or import its file on this page.

## Where each question can be answered (audited 2026-12-31)
At this audit, production builds sent no counts. Neither `EXPO_PUBLIC_PRODUCT_ANALYTICS` nor a Sentry DSN is set. The "app" column stays empty until both are set and someone says yes in Settings. The other sources need no tracking in the app.

| Question | Where it can be measured now | What the app could add | Limits |
| --- | --- | --- | --- |
| Do people see and open an event? | App Store Connect, In-App Events, per event | `deep_link_success`, `deep_link_failure` | The website has no visitor counter |
| Do people take part? | Nowhere | `journey_viewed`, `journey_started`, `journey_resumed`, `journey_completed`, `reminder_enabled`, `share_completed` | Cannot be split by event, on purpose |
| Do people finish setup? | Nowhere | `onboarding_started`, `onboarding_step_view` 1 to 6, `onboarding_completed`, `onboarding_skipped` | Setup comes before anyone can say yes, so first installs are missing. `onboarding_skipped` means finished without choosing a place, not left |
| Do people write a first reflection? | Nowhere | `activated`, once per phone | Marked as counted even before a yes, so later consent does not bring it back |
| Do people subscribe? | RevenueCat charts. App Store Connect, Sales and Subscriptions | `paywall_viewed`, `subscription_plan_selected`, `purchase_started`, `purchase_completed`, `purchase_cancelled`, `restore_completed` | RevenueCat's Paywall Conversion chart covers only pages RevenueCat draws, so it gets nothing from 1.1 |
| Do people come back? | App Store Connect, Retention (people who share data with Apple). RevenueCat, Active Customers | `daily_open` with days since the first, 0 to 30 or later | It is not cohort retention |
| Which features are used? | Nowhere | `collection_created`. Nothing for Quran, prayer, Qibla, recordings and rest mode, on purpose | Those say something about a person's worship |
| Does the app crash? | App Store Connect and TestFlight crash reports | Sentry, once a DSN is set | |
