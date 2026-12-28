# DeenNotes V1.1 release readiness

The application is not production-ready. Automated checks passed for tests, typecheck, lint, Expo Doctor, dependency check, and iOS export. Live Activities, purchases, audio hardware, and visual QA still need a physical iPhone and, for Lock Screen countdowns, a native build that this task did not create.

## Implemented and verified

- Local Mihrab Plus screen is the primary subscription experience. Hosted RevenueCat paywalls are unused.
- RevenueCat still supplies offerings, localized prices, eligibility, purchases, restoration, and entitlements.
- Ramadan companion includes the live countdown, preparation, Quran and charity goals, intentions, duas, journals, last ten nights, Eid recap, Shawwal planner, and development date previews.
- Support, legal, privacy, folders, and widget settings pages use the Mihrab layout.
- Continue reading, local reflections, and Salah planner keys are account-scoped. Account deletion clears those owner keys plus recordings, notes, drafts, and widget snapshots.
- Explicit Plus actions remain reachable during prayer and other active tasks. Unsolicited invitations stay suppressed.
- `npm test`: 98 passed, 1 skipped.
- `npm run mobile:typecheck`: passed.
- `npm run lint --workspace=mobile`: 0 errors, 0 warnings.
- `npm run mobile:doctor`: 20/20.
- `npx expo install --check`: up to date.
- `npx expo export --platform ios`: succeeded.
- Metro on port 8082 remained available. Port 8081 was not stopped.

## Implemented but awaiting device verification

- Quick settings sheets, Settings search, Today customization, and Ramadan companion layout.
- Draft restore, welcome-back copy, and rest-mode presentation.
- Contextual premium sheet dismissal and return to the previous screen.
- Local Plus screen pricing, savings, restore, and unavailable states.
- Audio playback, recording coordination, and account cleanup.
- Light/dark mode, Dynamic Type, VoiceOver, Arabic rendering, and safe areas.

## Partially implemented

- Some device preferences such as learning mode, continuity, and reading size remain shared on the device rather than owner-scoped.
- Sign-out clears the widget snapshot and query cache, and leaves that account’s local notes in place for a later sign-in.
- Automated tests cover engines more thoroughly than screen flows.
- The skipped generation-budget test can run locally with PostgreSQL. `pg_config`, `initdb`, and `psql` are not installed on this machine.

## Blocked

- Live Activity Lock Screen and Dynamic Island verification is blocked in Expo Go.
- This task forbade prebuild and EAS, so no native widget binary was produced.

## Requires a new native build

- `expo-widgets` plugin configuration, Live Activity extension, Lock Screen layout, Dynamic Island presentations, and authorization prompts.
- Confirmation that `NSSupportsLiveActivities` is present after a future prebuild.

## Requires external dashboard configuration

- Confirm RevenueCat offerings still expose monthly `deennotes_premium_monthly` and annual `deennotes_premium_yearly`.
- Confirm the entitlement identifier expected by the app.
- Do not change live offerings until those checks are done by hand.

## Remaining production blockers

- No physical-device QA evidence.
- No native Live Activity build.
- RevenueCat dashboard not reviewed in this pass.
- Unknown membership and Expo Go purchase unavailability must be rechecked on a store build.
- The AI generation budget integration test was skipped because local PostgreSQL is absent.

## Local preview

1. Use Node 22.
2. From `apps/mobile`, keep Metro on 8082: `npx expo start --go --port 8082 --lan`.
3. Do not stop a separate process on 8081.
4. Open Expo Go against the machine LAN address on port 8082.
5. Expect Live Activity controls to explain that Expo Go cannot show Lock Screen countdowns.
6. Expect App Store purchases to be unavailable in Expo Go when the configured key is an App Store key.
7. In a development bundle, Prayer → Ramadan includes date previews for every seasonal state.
