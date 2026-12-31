# DeenNotes 1.1 release readiness

Updated 2026-12-30, for branch `release/1.1-consolidation`. The code is a release candidate. It is not in the App Store, not on TestFlight, and nobody has tried it on an iPhone.

## Checked on this branch

| Check | Result |
| --- | --- |
| Tests | 373 passed. The AI budget test needs PostgreSQL and was also run on its own, and passed |
| Types and lint, website and app | Passed |
| Website production build | Passed. All ten event pages open, an unknown one says "not found" |
| iPhone bundle (`expo export`) | Passed |
| Expo Doctor | 18 of 18 |
| iOS project (`expo prebuild`) | Generates, with the widget and Live Activity in one extension. Not compiled |
| Widget | Drawn with the real `expo-widgets` runtime, all sizes. Not seen on an iPhone |
| Event links | All ten open from a cold start as a guest, in a browser. A link opened before setup is kept for after it |
| Large text (2x), dark mode, iPad | Main screens looked at in a browser |
| Database | All tables have row level security. Nobody but the server can read the AI counters |

## Waiting for the owner

1. **Ayahs and pictures.** Done on 2026-12-31. `docs/EVENT_APPROVALS.md` lists them, and a changed ayah loses its approval.
2. **Merging.** `main` deploys the website by itself. The event pages are not live until then, and the app shares links to them, so merge before the app is released.
3. **An iPhone build.** Then `docs/DEENNOTES_V1_1_DEVICE_QA.md` on a real iPhone and iPad.
4. **App Store Connect.** Events 01 and 02 must not go live before a version that opens them. Read the badge, purpose, dates and deep link of all ten and compare them with `src/shared/events.ts`.

## Settings to check by hand

- Netlify: `AI_PROVIDER=groq`, `GROQ_MODEL=openai/gpt-oss-20b`, `AI_DAILY_REQUEST_CAP=5`. Without a cap the AI is off, which is the safe side.
- Usage counts: off, and they stay off. Turning them on takes `EXPO_PUBLIC_PRODUCT_ANALYTICS=true` in the build, the App Store privacy answers, and a Sentry plan whose free limit is enough. People still have to say yes in Settings.
- Universal links: prepared and off. Steps are in `docs/EVENTS.md`.

## Subscriptions

- The app shows its own Plus screen for the `default` offering and for all ten test offerings (`apps/mobile/src/lib/purchases/paywall-experiment.ts`). The screens differ only in look, words, order, timing or the plan chosen first. Plans, prices and benefits never differ.
- Prices always come from the App Store. Weekly is not offered.
- All five experiments are drafts at 100% of new customers. Start **one**, only after purchase and restore work on a real iPhone, and only with enough new customers for an answer.
- The App Store and RevenueCat count different things: store visits, new customers and purchases are totals. They cannot be joined into one funnel for each person.

## Measuring where people come from

Apple does this without code in the app. In App Store Connect, App Analytics, make a campaign link for each place a link is posted, and a custom product page for each audience. Event results are under In-App Events. `/developer/analytics` can read Apple's CSV files in the browser.

## Known limits

- Setup has five short pages after the welcome, and each can be skipped. The design is frozen, so none were removed.
- iOS decides when a widget redraws. It is given a week of times, and asks people to open the app when they run out.
- `npm audit` reports advisories in Next's own PostCSS, `sharp`, `zod` 3 and the Expo tools. Every fix is a major version, so they are left for after 1.1.
