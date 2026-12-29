# DeenNotes mobile — screen audit (Mihrab v1.1)

> Superseded on 2026-12-28 by `mihrab-v1.1-completion-matrix.md`. Kept as the record of the earlier pass.

Branch: `redesign/deennotes-v1.1`. Audited: 2025-12-28 (final consistency pass).

Legend:

| DS adoption | `full` = ThemeProvider + design-system chrome/rows/fields; `partial` = mixed legacy tokens; `legacy` = static `stone`/`cardBg` shells |
| Dark mode | `yes` = `useTheme()` palette; `partial` = shell only; `no` = static light tokens |
| Functional | `ok` / `partial` / `dev-only` |
| Visual verify | `code-complete` = migrated in repo; `captured` = Expo Web 8084 screenshots; `pending` = needs device or web capture |

## Tab shell

| Route | Source | DS | Dark | Functional | Visual |
|-------|--------|----|------|------------|--------|
| `/(tabs)/` Today | `app/(tabs)/index.tsx` → `TodayTabScreen` | full | yes | ok | code-complete |
| `/(tabs)/quran` | `app/(tabs)/quran.tsx` → `QuranLibraryScreen` | full | yes | ok | code-complete |
| `/(tabs)/new` | `app/(tabs)/new.tsx` (tab placeholder) | full | yes | ok | code-complete |
| `/(tabs)/prayer` | `app/(tabs)/prayer.tsx` | full | yes | ok | code-complete |
| `/(tabs)/reflect` | `app/(tabs)/reflect.tsx` | full | yes | ok | code-complete |
| Tab chrome | `app/(tabs)/_layout.tsx`, `DeenNotesTabBar` | full | yes | ok | code-complete |

## Modals & sheets

| Route | Source | DS | Dark | Functional | Visual |
|-------|--------|----|------|------------|--------|
| `/new-sheet` | `app/new-sheet.tsx` | full | yes | ok | pending |
| Plus paywall | `PremiumPaywallModal.tsx` | partial | yes | ok (RevenueCat) | code-complete |
| AI consent | `AiConsentSheet` | full | yes | ok | code-complete |
| Account delete | `settings/index.tsx` → `Sheet` | full | yes | ok | pending |
| Recording discard | `DiscardConfirmSheet` | full | yes | ok | code-complete |

## Quran stack

| Route | Source | DS | Dark | Functional | Visual |
|-------|--------|----|------|------------|--------|
| `/quran/[surah]` | `QuranSurahReader` | full | partial (reader header) | ok | code-complete |
| `/quran/reading` | `app/quran/reading.tsx` | legacy | no | ok | pending |
| `/quran/notes` | `app/quran/notes.tsx` | legacy | no | ok | pending |
| `/quran/settings` | `app/quran/settings.tsx` | partial | partial | ok | pending |

## Reflection & compose

| Route | Source | DS | Dark | Functional | Visual |
|-------|--------|----|------|------------|--------|
| `/notes/[id]` | `app/notes/[id].tsx` | full | yes | ok | pending |
| `/compose/[mode]` | `app/compose/[mode].tsx` | full | yes | ok | pending |
| `/compose/plain_note` | `app/compose/plain_note.tsx` | full | yes | ok | code-complete |

## Worship & tools

| Route | Source | DS | Dark | Functional | Visual |
|-------|--------|----|------|------------|--------|
| `/qibla` | `app/qibla.tsx` | full (SceneTheme) | yes | ok* | code-complete |
| `/salah-planner` | `app/salah-planner/index.tsx` | full | yes | ok | code-complete |
| `/ramadan-prep` | `app/ramadan-prep.tsx` | legacy | no | ok | pending |
| `/recording/session` | `app/recording/session.tsx` | full (recording scene) | yes | ok* | code-complete |
| `/recordings` | `app/recordings/index.tsx` | full | yes | ok | code-complete |
| `/recordings/[id]` | `KhutbahRecordingDetailScreen` | full | yes | ok | code-complete |

\* Compass, mic, background audio require device QA (`docs/mobile-quran-playback-qa.md`).

## Auth & onboarding

| Route | Source | DS | Dark | Functional | Visual |
|-------|--------|----|------|------------|--------|
| `/onboarding` | `app/onboarding.tsx` | full | yes | ok | code-complete |
| `/login` | `app/login.tsx` | legacy | no | ok | pending |
| Launch gate | `MihrabLaunchGate` in `app/_layout.tsx` | full | yes | ok | code-complete |

## Settings hub & subpages

Stack headers hidden; each screen uses `SettingsPage` / `SettingsDocScreen` + `HeaderBar`.

| Route | Source | DS | Dark | Functional | Visual |
|-------|--------|----|------|------------|--------|
| `/settings` | `app/settings/index.tsx` | full | yes | ok | code-complete |
| `/settings/prayer` | `app/settings/prayer.tsx` | full | yes | ok | code-complete |
| `/settings/location` | `app/settings/location.tsx` | full | yes | ok | code-complete |
| `/settings/offline` | `app/settings/offline.tsx` | full | yes | ok | code-complete |
| `/settings/privacy` | `app/settings/privacy.tsx` | full | yes | ok | code-complete |
| `/settings/hijri` | `app/settings/hijri.tsx` | full | yes | ok | code-complete |
| `/settings/learning-mode` | `app/settings/learning-mode.tsx` | full | yes | ok | code-complete |
| `/settings/quran` | `app/settings/quran.tsx` | full | yes | ok | code-complete |
| `/settings/recordings` | `app/settings/recordings.tsx` | full | yes | ok | code-complete |
| `/settings/about` | `app/settings/about.tsx` | full | yes | ok | code-complete |
| `/settings/terms` | `app/settings/terms.tsx` | partial (doc + link styles) | yes | ok | pending |
| `/settings/faq` | `app/settings/faq.tsx` | partial | yes | ok | pending |
| `/settings/feedback` | `app/settings/feedback.tsx` | legacy | no | ok | pending |
| `/settings/invite` | `app/settings/invite.tsx` | legacy | no | ok | pending |
| `/settings/folders` | `app/settings/folders.tsx` | legacy | no | partial | pending |
| `/settings/widget` | `app/settings/widget.tsx` | legacy | no | ok | pending |
| `/settings/widget-preferences` | `app/settings/widget-preferences.tsx` | legacy | no | ok | pending |
| `/settings/continuity-preferences` | `app/settings/continuity-preferences.tsx` | legacy | no | ok | pending |
| `/settings/beta-feedback` | `app/settings/beta-feedback.tsx` | legacy | no | ok | pending |

## Internal (dev)

| Route | Source | DS | Dark | Functional | Visual |
|-------|--------|----|------|------------|--------|
| `/internal/qa` | `app/internal/qa.tsx` | legacy | no | dev-only | n/a |
| `/internal/navigation-audit` | `app/internal/navigation-audit.tsx` | legacy | no | dev-only | n/a |
| `/internal/subscription-qa` | `app/internal/subscription-qa.tsx` | legacy | no | dev-only | n/a |

## Shared components — Phase 3 notes

| Area | Status |
|------|--------|
| Today cards (`src/components/today/*`) | legacy `stone` tokens; used only on Today — follow-up |
| `PrayerReminderPrefs`, `NextPrayerCard` | partial legacy borders |
| `PrayerTimesCard` | legacy |
| Root `app/_layout.tsx` stack tint | static `stone` header (non-settings stacks) |
| Widget previews | legacy decorative |

## Visual review (Phase 4)

| Port | Purpose |
|------|---------|
| 8081 | Vox — do not use |
| 8082 | DeenNotes Metro — do not use |
| 8083 | Claude reference prototype — compare only |
| 8084 | Expo Web for redesigned app |

**2025-12-28:** Installed `react-native-web` + `react-dom` via `expo install`. `npx expo start --web --port 8084` serves HTTP 200 at `/`. Automated 390×844 light/dark captures via browser tooling timed out in this session — use device or local browser against 8083 (reference) vs 8084 (app). Do not substitute 8083 screenshots for native app screens.

Native-only (document, do not fake on web): Qibla compass, khutbah recording, RevenueCat IAP, lock-screen Quran controls, full notification scheduling.

## Engineering gates (Phase 5)

Re-run after each merge chunk: `npm test`, `npm run mobile:typecheck`, `npm run lint --workspace=mobile`, `npm run mobile:doctor`, `cd apps/mobile && npx expo export --platform ios`.

Skipped test: `src/lib/ai/generation-budget.test.ts` — guarded by `test.skipIf(!available)` when generation budget env/fixtures are unavailable locally; run when OpenAI/budget test harness is configured.