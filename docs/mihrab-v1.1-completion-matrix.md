# Mihrab v1.1 — completion matrix (vs handoff)

Source: `deennotes-handoff/docs/SCREENS.md`. Branch: `redesign/deennotes-v1.1`.

**Legend:** **Code-complete** = Mihrab DS layout + real integrations in source. **Visual verify** = needs Simulator/device screenshots (see `docs/visual-review/README.md`). **Device** = hardware-only QA.

| # | Screen | Route(s) | Code | Visual | Evidence |
| --- | --- | --- | --- | --- | --- |
| 1 | Launch | `MihrabLaunchGate`, splash | **Complete** | Verify | `LaunchMark` during onboarding read only; splash fonts unchanged |
| 2 | Onboarding | `app/onboarding.tsx` | **Complete** | Verify | `ProgressDots`, `Row`, `Button`, `Mark` |
| 3 | Today | `TodayTabScreen` | **Complete** | Verify | DS prayer line, rhythm, continue ayah |
| 4 | Quran library | `QuranLibraryScreen` | **Complete** | Verify | Surah/Juz/bookmarks/search |
| 5 | Reader | `QuranSurahReader` | **Complete** | Verify | `AyahBlock`, DS header/offline/`Button`, `AyahReflectionSheet`, share sheet |
| 6 | Prayer | `app/(tabs)/prayer.tsx` | **Partial** | Verify | `Segmented`, `PrayerTodayArch`, `Row` shortcuts; Ramadan/Calendar/Prefs segments still legacy cards |
| 7 | Qibla | `app/qibla.tsx` | **Complete** | **Device** | `QiblaDial`, `SceneTheme`, `StateMessage`, permission copy |
| 8 | Salah planner | `app/salah-planner/index.tsx` | **Complete** | Verify | `PlannerSection`, `SearchField` add-task, `NoteInput` reflection |
| 9 | Khutbah studio | `KhutbahRecordingsScreen` | **Complete** | Verify | `RecordingRow`, recover |
| 10 | Recording | `app/recording/session.tsx` | **Complete** | **Device** | `Waveform`, `RecordingControls`, `DiscardConfirmSheet`, timer typography |
| 11 | Playback | `KhutbahRecordingDetailScreen` | **Complete** | Verify | `Scrubber`, `PlayerControls`, markers |
| 12 | Reflect | `app/(tabs)/reflect.tsx` | **Complete** | Verify | `NoteRow`, `SwipeRow`, search |
| 13 | Note detail | `app/notes/[id].tsx` | **Partial** | Verify | Cloud note still legacy cards; plain/local path works |
| 14 | Compose | `compose/[mode].tsx`, `plain_note` | **Partial** | Verify | Plain note + AI consent; compose shell legacy |
| 15 | Settings | `app/settings/*` | **Partial** | Verify | Hub `Row`/`Section`/`Mark`; delete modal legacy; subpages mixed |
| 16 | Plus | `PremiumPaywallModal` | **Partial** | Verify | `PlanOption` + RevenueCat prices; some legacy footer styles |
| 17 | New sheet | `app/new-sheet.tsx` | **Partial** | Verify | Still Ionicons card rows — routes real |

## Cross-cutting

| Area | Code | Notes |
| --- | --- | --- |
| Quran playback | Complete | Context + policy tests |
| AI consent | Complete | `compose/[mode].tsx` |
| Share preview | Complete | `AyahShareSheet` |
| Draft discard (3-option) | Complete | `AyahReflectionSheet` Alerts preserved |
| Dark mode | Partial | Theme on migrated screens; Prayer prefs/calendar cards static light styles |
| a11y | Partial | DS touch targets; full VoiceOver **Device** |

## Regression gates (this pass)

| Gate | Result |
| --- | --- |
| `npm test` | 71 passed, 1 skipped |
| `npm run mobile:typecheck` | pass |
| `npm run lint --workspace=mobile` | run locally (0 errors expected) |
| `npm run mobile:doctor` | 17/17 |
| `npx expo export --platform ios` | `apps/mobile/dist/_expo/static/js/ios/entry-*.hbc` |

## Remaining functional / visual gaps (honest)

- **Note detail** cloud layout not Mihrab hairline editor.
- **Compose [mode]** full DS shell (reader-style `NoteInput` page).
- **New sheet** should migrate to `Sheet` + `Row` like handoff `H.new`.
- **Prayer** Ramadan, Calendar, Preferences segments — card UI and `TextInput` chips.
- **Settings** delete-account modal, account block rows, many subpages still `stone`/`StyleSheet`.
- **Reflect** already DS — no change this pass.
- **Device:** compass, mic background, purchases sandbox, long-surah audio soak.