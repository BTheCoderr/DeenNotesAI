# DeenNotes 1.1 release readiness

Updated 2026-12-31. The release candidate is the tip of `release/1.1-consolidation`. It goes into `main` as a fast-forward, so the commit that was checked is the commit that gets built. No iPhone build has been made, and nobody has tried 1.1 on an iPhone or iPad.

The last round finished what was left of the second Reflect version: sorting and removing bookmarks in the Quran tab, a Ramadan countdown to share, sharing a takeaway from a recording, changing the words for one share, and letters on a card that fit a long ayah. It also added a gratitude journal that is open all year, apart from the April journey, and a weekly recap. The recap is made on the phone, and remembers reading only after someone turns that on.

## Tested

| Check | Result |
| --- | --- |
| Tests | 394 passed, none skipped, with the AI budget test on a real PostgreSQL |
| Types and lint, website and app | Passed |
| Website production build, iPhone bundle (`expo export`) | Passed |
| Expo Doctor | 18 of 18, packages up to date |
| GitHub checks | Run on `main` and on every release branch |
| Build archive (`eas build:inspect --stage archive`) | Every tracked file is in it, and no key, password or local setting |
| iPhone project made from that archive with production settings | Name DeenNotes, version 1.1.0, `io.deennotes.app`, the three icons, the splash, the widget extension and the app group |
| Live event pages | All ten answer, with the right dates, words, picture and App Store link, and fit a phone. The wording before, during and after was checked by moving the browser's clock. An unknown event is a 404 |
| Events in the app, in a browser | All ten open from their address as a guest and with a pretend sign-in. After A Gentle Return ended, the reflection was still in Reflections for both. After signing out, the account's reflection was not shown |
| Large text (2x), dark mode, iPad | Main screens looked at in a browser |
| Widget | Drawn with the real `expo-widgets` runtime. Never compiled |

Not tested, because it takes a real iPhone: purchases, restore, `deennotes://` links from other apps, the widget, reminders, recording, VoiceOver and the compass.

## What stops the release

1. An iPhone build. It is the first one with the widget extension.
2. `docs/DEENNOTES_V1_1_DEVICE_QA.md` on a real iPhone and iPad, its short list first.
3. Apple's review, in time for January 11, 2027, when event 01 starts.

## TestFlight build

Production profile, App Store distribution, version 1.1.0. EAS sets the next build number, 30. Universal links and usage counts stay off.

Build 29 had no widget. The new extension, `io.deennotes.app.ExpoWidgetsTarget`, needs its own signing profile, and both it and the app need the app group `group.io.deennotes.app`. So run the first build by hand, without `--non-interactive`, and sign in to Apple when EAS asks.

From `apps/mobile`, on `main`. The first command makes the build, the second sends it to Apple.

```bash
eas build --platform ios --profile production
```

```bash
eas submit --platform ios --profile production --latest
```

After 1.1 is in the App Store, set `SHOWS_UPCOMING_APP` to `false` in `src/lib/app-download.ts`.

## By hand in App Store Connect

- Events 01 and 02 must not go live before a version that opens them.
- For all ten events compare the name, dates, badge, purpose and deep link with `src/shared/events.ts`.
- Confirm the Production and Sandbox Server Notification addresses, version 2.
- App Privacy: compare the answers with the live privacy page.
- Version 1.1.0: words and pictures from the App Store package.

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

## Branches and pull requests, kept until device testing passes

| Branch | Safe to remove? |
| --- | --- |
| `claude/project-thread-0d3aob`, `claude/project-thread-3kubhb`, `feat/deennotes-growth-foundation`, `fix/reciters-surah-names-ipad`, `redesign/deennotes-v1.1`, `restore-qibla-salah-planner` | Yes. Every commit is in `main` |
| `chore/repo-hardening` | Yes. Its 15 commits are not in `main`, but its files are, with small later changes to the checks, the changelog and the README |
| `feature/ios-widgets-1.1.0` | Yes, once the new widget works on an iPhone. It holds an unfinished widget written another way |

| Pull request | Asks for | Now installed |
| --- | --- | --- |
| 3 `@quranjs/api` | 3.10.0 | 3.21.0 |
| 4 `expo-constants` | 58.0.7 | 58.0.16 |
| 5 `expo-location` | 57.0.20 | 58.0.24 |
| 6 `@sentry/react-native` | 8.28.0 | 8.28.1 |
| 9 `expo-updates` | 58.0.9 | 58.0.25 |
| 11 `react-native-purchases` | 10.10.2 | 10.16.2 |
| 12 `react-native-safe-area-context` | 5.10.0 | 5.11.1 |
| 13 `@tanstack/react-query` | 5.104.0 | 5.109.0 |
| 10 `@react-navigation/native` | 7.4.1 | Not used any more |
| 7 `dotenv` | 18.0.4 | 16.6.1. A major change, not needed for 1.1 |
| 8 `@types/node` | 26.6.3 | 22.20.8. Should match Node 22, which the server uses |

All eleven conflict with `main`, and all are safe to close.

## Known limits

- Setup has five short pages after the welcome, and each can be skipped. The design is frozen, so none were removed.
- iOS decides when a widget redraws. It is given a week of times, and asks people to open the app when they run out.
- `npm audit` reports advisories in Next's own PostCSS, `sharp`, `zod` 3 and the Expo tools. Every fix is a major version, so they are left for after 1.1.
