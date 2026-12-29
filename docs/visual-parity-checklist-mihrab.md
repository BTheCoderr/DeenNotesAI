# Mihrab Bookmark — visual parity checklist (local)

Compare each row on **device or simulator** against `http://localhost:8083/` (handoff prototype). Mark: **Match / Partial / Gap**.

| Screen | App route | Prototype `V.*` | Status | Known gaps |
| --- | --- | --- | --- | --- |
| Today | `/(tabs)/` | `V.today` | Partial | Continue-reading ayah loads from API; compare typography with prototype |
| Quran library | `/(tabs)/quran` | `V.quran` | Match | Gear opens Quran prefs only |
| Reader | `/quran/[surah]` | `V.reader` | Partial | Real CDN audio + scroll-to-ayah; Mihrab mini-player (not prototype timers) |
| Prayer | `/(tabs)/prayer` | `V.prayer` | Partial | Arch + rows; duplicate next/times cards removed on Today segment |
| Qibla | `/qibla` | `V.qibla` | Partial | `QiblaDial` + facing scene; copy not fully handoff voice |
| Salah planner | `/salah-planner` | `V.planner` | Gap | Restyle with `PlannerSection` not started |
| Reflect | `/(tabs)/reflect` | `V.reflect` | Partial | `NoteRow` + swipe delete for local notes; cloud delete still in note detail |
| Plain note | `/compose/plain_note` | `H.write` | Partial | New local-only path |
| Khutbah studio | `/recordings`, `/recording/session` | `V.studio` / `V.recording` | Gap | Recording UI not Mihrab-themed |
| Settings | `/settings` | `V.prefs` | Partial | Mihrab mark in header; rows still legacy |
| Plus | paywall modal | `V.plus` | Partial | `PlanOption` available; modal shell legacy |
| Onboarding | `/onboarding` | `V.city`… | Gap | Six-step flow not restyled |
| Dark mode | system / prefs | `screens/dark/*` | Partial | Settings → Appearance (light / dark / match system); per-screen audit ongoing |

## Regression gates

- `npm test`
- `npm run mobile:typecheck`
- `npm run lint` (mobile workspace)

## Handoff source

`deennotes-handoff/` — `prototype/app/screens.js`, `screens/light`, `DESIGN_SYSTEM.md`, `IMPLEMENTATION.md`.