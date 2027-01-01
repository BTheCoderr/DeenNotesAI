# DeenNotes growth foundation (proposed v1.1)

For the optional PostHog TestFlight build, use the [current mobile analytics guide](DEVELOPER_ANALYTICS.md). The original proposal below describes Sentry builds.

## Scope and rollout
- No new dependency, vendor, subscription, deployment, schema migration, or paid service.
- Existing Sentry DSN is reused only after setting EXPO_PUBLIC_PRODUCT_ANALYTICS=true in an explicitly approved release build. Default is off, and even enabled builds require user opt-in.
- Verify Sentry plan, event quota/overage controls, consent UX, App Store privacy disclosures, and actual request payloads in TestFlight before enabling production. Standalone counts consume Sentry event quota: do not enable if spending cannot be capped at zero.
- No replay, account ID, device ID, location, prayer tracking, religious selections, note text or recording data in optional product events. Sentry receives standard network metadata; do not call the transport anonymous. The existing diagnostic channel is separate.
- Consent is stored locally and can be revoked in Privacy. No historical event backfill. Previously delivered reports are not erased by turning the setting off. Disable on storage errors in the current runtime.
- No timed paywall after onboarding or first generation; user-requested upgrade and feature/quota gates remain. Old queued onboarding flags are no longer consumed.

## Measurement definitions and caveats
- Filter standalone Sentry events by product_analytics=1. Group by metric and dimension. Use event counts (not distinct people).
- onboarding_step_view dimension 1–6: once per displayed step per onboarding screen mount for consenting users. Skipping is separate from completing. Replays can count; late opt-in and opt-out can bias ratios.
- daily_open dimension 0–30 or later: once per consenting installation per local calendar day after opt-in, no ID transmitted. Day 0 means consent cohort start, NOT app install. Directional D1/D7 ratios require mature cohorts and matching time windows; aggregate counts do not give individual histories. Reinstalls, clock changes, failed delivery and opt-outs bias results.
- activated: generic first-save count, not a record of faith practice. First saves before consent are not backfilled.
- premium_prompt_requested: requests, not verified impressions. premium_outcome: RevenueCat result. Custom purchase events may count attempts, not people. Use RevenueCat/App Store Connect for actual subscriber and revenue totals.
- Sentry delivery is best-effort; counts are lower bounds. No lifetime retention, user-level funnel, or A/B attribution is implied. Existing Sentry diagnostics do not become an analytics dataset.

## TestFlight acceptance checklist
1. Fresh install: no product events or consent dialog until configured; usage consent switch off by default.
2. Skip welcome: opens Today, no paywall, separate skip count if opted in.
3. Complete all six steps, navigate back and forward: one step count per mount and completion only once per completed flow; no timed paywall.
4. Save first reflection/generate first free note: no forced prompt; explicit upgrade and quota gates still work; purchase and restore sandbox.
5. Opt in then out: verify no new product events after opt-out, on app open or resume. Verify failed storage is non-blocking.
6. Inspect captured Sentry payloads, especially error/breadcrumb/context/user fields. Confirm only allowed product fields, release metadata and SDK/network metadata; verify Sentry cost cap.
7. Check day 0/1/7 simulated calendar dates and duplicate opens; verify app store privacy disclosures before enabling.
8. Confirm web and mobile CI, actual supported iPhone build and offline UX before merge/submission.

## App Store experiment (not applied)
Current working hypothesis: position around daily Muslim routines, not AI alone. Candidate title: DeenNotes: Muslim Daily Guide. Subtitle: Quran, Salah & Daily Planner. Verify keyword demand, Apple metadata rules, existing display name and localization before publishing.
Screenshot narrative using actual in-app features: Today / Prayer schedule / Quran reader / private journal / Salah planner / learning and Ramadan preparation. Use real TestFlight screens only. Record App Store Connect acquisition baseline with matching dates and source, then compare after enough impressions. Do not promise download lift.

## Next
Verify existing App Store impressions vs first-time downloads by source/date; obtain RevenueCat aggregate metrics, then prioritize the biggest demonstrated bottleneck. No production changes until explicit release review.

## Plus screen A/B test
- The RevenueCat offering decides which plan is selected when the Plus screen opens: `dn11_selection_b` starts on Monthly; `dn11_selection_a`, `default` and anything unknown start on Yearly. Prices, plans and words are the same for everyone, and a tapped plan is never overridden.
- The app tells RevenueCat once per opening that the Plus screen was shown, with that offering. This goes to RevenueCat under its customer ID, separately from the optional usage counts, so the privacy policy and the App Store privacy answers (Usage Data, Product Interaction) should mention it before release.
