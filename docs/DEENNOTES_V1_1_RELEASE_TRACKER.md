# DeenNotes V1.1 release tracker

Branch: `redesign/deennotes-v1.1`  
Updated: 2026-12-28  
Status key: `[ ]` Pending · `[~]` In progress · `[x]` Implemented and verified · `[P]` Partially implemented · `[N]` Requires native verification · `[B]` Blocked

> Update, 2026-12-28: the quick settings sheets, settings search and shortcuts, the setup checklist and adaptive personalization (phases 2 to 4) were removed for the simpler eight-row Settings. Current state: `mihrab-v1.1-completion-matrix.md`.

This tracker inventories the V1.1 master task and the later stabilization audit. Earlier navigation and settings work on the same branch was preserved.

## Inspection notes

- Expo SDK 58.1.5, React Native 0.88.2, expo-router 58.1.2.
- DeenNotes Metro remains on port 8082. Port 8081 was left alone.
- Quran audio already uses `expo-audio`. `expo-av` is not a dependency.
- The local Mihrab Plus screen is the primary subscription experience. RevenueCat still supplies offerings, localized prices, eligibility, purchases, restoration, and entitlements.
- The blue floating gear is Expo Go tooling and was left unchanged.
- Live Activities require a development build. This task forbids prebuild and EAS.

## Phase 0 — Tracker

- [x] Tracker created and updated through implementation and stabilization.

## Phase 1 — Navigation and application flow

- [x] Five bottom positions: Reflect, Today, Create (+), Quran, Prayer. Center action opens the creation sheet. Accessibility label is “Create a reflection”.
- [x] Emerald settings gear on Reflect, Today, Quran, and Prayer via `AppScreenHeader`.
- [x] 44-point targets and safe-area headers on primary tabs and settings pages.
- [P] Tab state is preserved by the tab navigator. Prayer and Quran segments are restored from local storage.
- [x] Settings Done and secondary Back with fallback to Today.
- [P] Secondary screens use Back, Close, or Done. A full route-by-route device pass is still required.
- [x] Blue floating gear identified as Expo Go Tools. Left unchanged.
- [P] Internal audit routes stay behind `__DEV__`.

Files: `apps/mobile/app/(tabs)/*`, `apps/mobile/src/components/navigation/AppScreenHeader.tsx`, `apps/mobile/src/lib/navigation/safe-back.ts`, `apps/mobile/src/lib/tab-segment-storage.ts`.

## Phase 2 — Contextual quick settings

- [x] `QuickSettingsSheet` covers the requested Today, Reflect, Quran, and Prayer groups and opens All Settings.
- [x] Same preference stores as full Settings.
- [N] Swipe dismissal, Reduce Motion, and VoiceOver need a device pass.

## Phase 3 — Settings redesign

- [x] Searchable hub with Profile, Membership, Personalization, Worship, Quran, Reflections, Notifications and Live Activities, Privacy and Security, and Support.
- [x] Keyword aliases open catalog destinations.
- [x] Up to three recently used shortcuts, owner-scoped.
- [x] Optional setup checklist.
- [x] Reset personalization.
- [x] Membership card, restore, manage, and unavailable states.
- [x] Remaining support, legal, privacy, folders, and widget pages use the Mihrab settings layout.
- [P] A device visual pass is still required.

## Phase 4 — Adaptive personalization

- [x] Local rules engine, optional, explainable, resettable, owner-scoped, offline.
- [x] No worship scoring and no sensitive analytics.

## Phase 5 — Customizable Today

- [x] Section order, hide, restore, primary focus, and reset.
- [x] Accessible move up/down alternative to drag and drop.
- [x] Owner-scoped persistence.
- [x] Empty sections offer an action instead of a blank card.

## Phase 6 — Ramadan companion

- [x] Seasonal engine from Hijri month/day and local prayer timestamps. No hardcoded Ramadan dates.
- [x] Before, during, last ten, Eid, post-Ramadan, and next preparation.
- [x] Animated countdown hero, schedule freshness, preparation checklist, Quran goal, intentions, duas, charity goal, fasting journal, Taraweeh notes, last ten nights, Eid recap, and Shawwal planner.
- [x] Essential Ramadan companion is free. Month calendar planner remains a Plus surface.
- [x] Development-only date overrides expose every seasonal state and are ignored when `__DEV__` is false.
- [N] Live seasonal UI against a real Hijri month needs device and calendar verification.

## Phase 7 — Live Activities

- [x] Installed `expo-widgets@~58.0.35` and `@expo/ui@~58.2.1`.
- [x] `createLiveActivity` with the `widget` directive. No home-screen `widgets[]` entry.
- [x] Iftar, Fajr, and next-prayer source, Lock Screen and Dynamic Island layouts, native `timerInterval` / `countsDown`.
- [x] Opt-in settings default off. Eight-hour eligibility. Expo Go runtime guards. Development two-minute preview.
- [N] Lock Screen appearance, Dynamic Island, and authorization require a new native build.
- [B] Expo Go cannot host Live Activities. Prebuild and EAS were not started.

## Phase 8 — Subscription decision engine

- [x] Central presentation policy and triggers.
- [x] Cooldowns, three-session threshold, and suppression of unsolicited invitations during reading, audio, recording, prayer, Qibla, and composition.
- [x] Explicit Plus actions remain reachable while those activities are in progress.
- [x] Unknown entitlement is not treated as free for unsolicited invitations.

## Phase 9 — Contextual premium experiences

- [x] Contextual sheet for offline audio, recording, AI credits, advanced reminders, and planning.
- [x] Free alternative and dismiss return to the previous context.
- [N] Sheet behavior on device.

## Phase 10 — Plus screen

- [x] Local Mihrab Plus screen is the primary subscription experience.
- [x] Hosted RevenueCat paywall cannot replace the local screen.
- [x] Prices come from RevenueCat `priceString`. Savings are computed from store prices. No hardcoded store prices.
- [x] Trial/intro copy appears only when the store returns `introPrice`.
- [x] Close, restore, manage, terms, and privacy.
- [P] Dashboard offerings were not inspected or changed. Manual RevenueCat review is still required.

## Phase 11 — Entitlements

- [x] Existing free core preserved. No new restrictions invented.
- [x] Personal AI quota exhaustion can open a contextual Plus sheet.
- [x] Shared daily capacity exhaustion does not open an upgrade prompt and keeps the draft.
- [x] Advertised Plus benefits are gated in the app: more AI reflections, khutbah recordings, offline listening, advanced reminders, month planner, and cloud reflection library.
- [P] Plus still cannot bypass the shared daily cap; server policy was not changed.

## Phase 12 — Ethical retention

- [x] Welcome back, continue reading, drafts, weekly recap, intentions, rest-aware copy.
- [x] No streaks, scores, guilt, or inactivity punishment.

## Phase 13 — Consent-aware analytics

- [x] Generic subscription events added to the closed vocabulary.
- [x] Trigger and plan dimensions are allowlisted. Private attributes are dropped.
- [x] Transmission still requires analytics consent.

## Phase 14 — Audio and recording

- [P] Existing `expo-audio` playback, repeat, speed, cache, and recording storage were inspected and left in place.
- [N] Hardware playback, interruptions, and recording require a physical device.
- [x] No legacy `expo-av` migration was required.

## Phase 15 — Production cleanup

- [x] User-facing Plus, Ramadan, calendar, support, and settings copy was rewritten. Development overrides and internal tools stay behind `__DEV__`.
- [P] Remaining screens still need a string-by-string device audit.

## Phase 16 — Visual consistency

- [x] Settings, support, Plus, and Ramadan screens use Mihrab tokens, Newsreader/serif styles, emerald, ivory, and hairline rows.
- [N] Representative sizes, Dynamic Type, VoiceOver, Arabic clipping, and screenshots need a device pass.
- [B] Browser screenshot tooling does not drive Expo Go on this machine.

## Phase 17 — Regression tests

- [x] Engine tests cover owner scope, personalization, dashboard order, Ramadan 29/30 and Fajr/Maghrib boundaries, Live Activity eligibility, subscription cooldowns, settings search, analytics exclusions, session gaps, and development date overrides.
- [x] Safe-back fallback and Ramadan day timestamp mapping.
- [P] UI navigation, purchase flows, and audio coordination are not fully covered by automated UI tests.

## Phase 18 — Final verification

- [x] `npm test` — 98 passed, 1 skipped.
- [x] `npm run mobile:typecheck` — passed.
- [x] `npm run lint --workspace=mobile` — 0 errors, 0 warnings.
- [x] `npm run mobile:doctor` — 20/20.
- [x] `npx expo install --check` — dependencies up to date.
- [x] `npx expo export --platform ios` — succeeded.
- [x] Metro on 8082 returned status 200 and bundled the updated screens. Port 8081 was not stopped.

## Blockers

- Live Activities need a development build. Prebuild and EAS are out of scope.
- Physical iPhone QA is required before any production claim.
- RevenueCat dashboard offerings were not modified.
- The skipped AI budget test needs a local PostgreSQL install. It does not need paid infrastructure.
