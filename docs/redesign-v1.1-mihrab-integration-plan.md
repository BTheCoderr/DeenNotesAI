# DeenNotes v1.1 — Mihrab Bookmark integration plan

**Branch base:** `redesign/deennotes-v1.1` from PR #14 @ `f0b045729b7eaecc04cec66b448762e8b979309d`  
**Handoff (local):** `~/Downloads/deennotes-handoff 2/` (also `~/Downloads/DeenNotes-Handoff.zip`)  
**Approved identity:** Mihrab Bookmark (`design-source/logo-concepts/1-mihrab-bookmark/`, `logo/repo-drop-in/`)  
**Prototype (LAN):** `http://<LAN>:8083/` → `prototype/app/index.html`

## Handoff inventory

| Asset | Path |
| --- | --- |
| Interactive prototype | `prototype/source/`, `prototype/app/`, `prototype/standalone/DeenNotes-prototype.html` |
| Design system | `DESIGN_SYSTEM.md` |
| Implementation guide | `IMPLEMENTATION.md`, `docs/SCREENS.md`, `docs/COMPONENTS.md` |
| Tokens | `tokens/tokens.json`, `react-native/theme/tokens.ts`, `design-tokens.compat.ts` |
| RN reference UI | `react-native/components/`, `react-native/README.md` |
| Logo SVG/PNG | `logo/svg`, `logo/png`, `logo/repo-drop-in` |
| Fonts | `fonts/` (Newsreader, Amiri, Inter weights) |
| Screenshots | `screens/light`, `screens/dark`, `screens/iphone-se-largest-text/` |

## RN app today vs handoff

- **Tokens:** App uses `apps/mobile/src/theme/design-tokens.ts` (green `#127A63`, stone palette). Handoff uses `#0B4634` / `#FBF7EC` book-page system with compat bridge.
- **Brand:** App still uses DN monogram components. Handoff supplies Mihrab `Mark` + new wordmark ratio.
- **Prayer UI:** App has `NextPrayerCard`, arch not yet Mihrab-shaped; handoff specifies `PrayerArch`, `PrayerLine`, true-spacing arch.
- **Prototype:** Full tab flow + inspector panel; RN matches routes in Expo Router but visual language differs.

## Step 0 — Fix first (before visual redesign)

See verification table in team chat / IMPLEMENTATION.md §5. Ship on a dedicated PR from this branch (or `fix/v1.1-blockers` cherry-picks).

## Steps 1–10 (from handoff)

Follow `IMPLEMENTATION.md` §2: dependencies → logo/assets → shared components → screen-by-screen → dark mode. Each step is independently releasable. Native deps (`react-native-svg`, Reanimated 4, gesture-handler, haptics) require a **future** dev build — not started in this phase.

## Mihrab Bookmark rollout (approved)

1. **Repo-drop-in assets** → `apps/mobile/assets/*` per IMPLEMENTATION §4 (light/dark/tinted iOS icons, splash plugin block).
2. **Compat theme** → copy `react-native/theme/` + `design-tokens.compat.ts`; old screens pick up new colours without layout rewrites.
3. **Brand components** → replace drawing in `DeenNotesAppIconMark.tsx` / wordmark with SVG `Mark`; keep export names.
4. **Prayer / Today** → `PrayerLine` + arch after Step 0 date/location fixes.
5. **Ribbon language** → bookmark ribbon on ayah notes, gold tick on Today (design-system §5).

## Acceptance

Use `IMPLEMENTATION.md` §8 (LA Maghrib, London no-Providence, resume scroll, offline surahs, reflection access, etc.).

## Out of scope (this integration track)

- EAS builds, production env, RevenueCat dashboard copy (bug #7)
- Dependency patch bumps unless required for compile
- Groq activation / server `AI_PROVIDER` switch