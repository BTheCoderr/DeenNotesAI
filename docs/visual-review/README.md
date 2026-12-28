# Mihrab v1.1 — visual review assets

Native screenshots require a simulator or device build (no EAS/prebuild was run on this branch per project constraints).

| Screen | Native evidence | Reference |
| --- | --- | --- |
| Onboarding | `app/onboarding.tsx` — ProgressDots, Row choices, Mark | Handoff `docs/SCREENS.md` onboarding |
| Khutbah studio | `KhutbahRecordingsScreen.tsx` | Handoff studio list |
| Khutbah playback | `KhutbahPlayer.tsx` + `KhutbahRecordingDetailScreen.tsx` | Handoff player + scrubber |
| Quran reader sheet | `AyahReflectionSheet.tsx` — `Sheet`, `AyahQuote` | Handoff reflect sheet |
| Share ayah | `AyahShareSheet.tsx` — `ShareCard` preview | Handoff share card |
| Settings docs | `SettingsDocScreen.tsx` — `SettingsPage` | Handoff settings typography |

**Prototype only (do not substitute for native QA):** `http://localhost:8083/` when the handoff dev server is running.

**Suggested capture command (local, after Metro is up):** open each route in iOS Simulator and save PNGs into this folder with the screen slug, e.g. `onboarding-step-1.png`.