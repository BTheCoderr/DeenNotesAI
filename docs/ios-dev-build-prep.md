# iOS development build prep (v1.1) — no EAS yet

## Preconditions

- Branch: `redesign/deennotes-v1.1` with the local v1.1 commits applied
- For an iPhone use the `development:device` profile. The `development` profile is for the simulator only
- The app group `group.io.deennotes.app` must exist on the Apple account for the widget and Live Activity
- Checked without building on 2026-12-28: config resolves (1.1.0, `io.deennotes.app`, background audio, microphone, motion and location messages), and the iOS JavaScript export succeeds
- `apps/mobile` uses **Expo SDK 58** + `expo-dev-client` (matches current **Expo Go** on device)
- `UIBackgroundModes` includes `audio` (`app.json` / `app.config.js`)
- Env: `EXPO_PUBLIC_*` and Supabase keys as today (no production credential changes)

## Align SDK 58 dependencies (monorepo)

**Always run Expo CLI from `apps/mobile`** (or `npm run mobile:deps:check` from repo root). Running `npx expo install --check` at the repo root picks the wrong SDK and can conflict with root `package.json` `overrides`.

```bash
cd apps/mobile
npx expo install --check   # or --fix
cd ../..
npm test
npm run mobile:typecheck
npm run lint --workspace=mobile
npm run mobile:doctor
```

Expo Go on device must match **SDK 58**. Use Node **22.13+ LTS** or **24.3+** (avoid unsupported odd majors like 23.x).

After dependency changes: `npm install` from repo root, then `cd apps/mobile && npx expo start --go --port 8082 --clear`.

## Local native project (when you are ready)

```bash
cd apps/mobile
npx expo prebuild --platform ios --clean
```

Then open `apps/mobile/ios/*.xcworkspace` in Xcode, select a development team, run on device.

## Dev client run (without EAS)

```bash
cd apps/mobile
npm run start:dev
```

Build and install the dev client once from Xcode (or later via `eas build --profile development:device` when approved).

## QA focus before TestFlight

- Quran playback: continuous, repeat, background — see `docs/mobile-quran-playback-qa.md`
- Khutbah record while Quran was playing (should stop Quran)
- Reciter change during cached offline ayah
- Prayer arch with real city location
- Plus paywall prices from RevenueCat sandbox

**Do not** run `eas build` or App Store submit until explicitly requested.