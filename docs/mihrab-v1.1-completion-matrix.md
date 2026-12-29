# DeenNotes v1.1 completion matrix

Compared with the original design handoff on 2026-12-28. Base: PR 15 (`redesign/deennotes-v1.1`, 40e6f23) plus the local commits on top of it.

**Before** is the audit of 40e6f23. **Now** is the state after this work. Every screen was viewed in light and dark, running the real app code in a browser at 390 × 844, and most also at 320 × 568. A browser is not an iPhone, so the last column lists what only a phone can show.

| # | Screen | Before | Now | Still needs a phone |
| --- | --- | --- | --- | --- |
| 1 | Onboarding | Legacy UI | Fully implemented | Location and notification permission prompts |
| 2 | Today | Partial | Fully implemented | Large text |
| 3 | Quran library | Fully implemented | Fully implemented | Large text |
| 4 | Quran reader | Fully implemented | Fully implemented | Listening with the phone locked, calls, Bluetooth |
| 5 | Ayah reflection | Partial | Fully implemented | Keyboard over the sheet |
| 6 | Tafsir | Legacy UI | Fully implemented | None known |
| 7 | Prayer times | Partial, functions missing (day arrows, bells) | Fully implemented | Reminders arriving on time over several days |
| 8 | Qibla | Partial | Implemented, requires a phone | Compass direction and the facing state |
| 9 | Salah planner | Partial | Fully implemented | None known |
| 10 | Khutbah Studio (recording) | Legacy UI | Implemented, requires a phone | Microphone, recording while locked, interruptions |
| 11 | Khutbah playback | Partial | Fully implemented | Sound of a real recording |
| 12 | Personal notes | Partial | Fully implemented | None known |
| 13 | New reflection | Legacy UI | Fully implemented | None known |
| 14 | Settings | Legacy UI | Fully implemented (eight rows and Appearance) | Swipe down to close |
| 15 | DeenNotes Plus | Partial | Implemented, requires a phone | Real App Store prices, purchase, restore |

Also redesigned: sign in, AI writing page, Calendar, Ramadan, tafsir picker, every Settings page and the recitation player.

## The ten checks

| Check | Result | How |
| --- | --- | --- |
| 1. Continuous playback | Pass in a browser | Al-Ikhlas 1 to 4, Al-Baqarah 1 to 94 and 280 to 286, in order with none skipped. Short silent clips stood in for the recitation |
| 2. Stops at the final ayah | Pass in a browser | Stopped after 112:4 and 2:286. Repeat ayah and repeat surah loop until changed |
| 3. No overlap with recording | Pass in unit tests, needs a phone | Nothing can start while recording, recording silences both players, one player pauses the other |
| 4. Reciter change | Pass in unit tests | Saved audio is kept per reciter. A paused ayah loads again in the new voice and stays paused |
| 5. Poor connection, interrupted or missing files | Pass in tests and a browser | Partial, empty, 404 and web page downloads are thrown away. A bad saved file streams instead. A failed ayah keeps its place with Try again |
| 6. Free notes without AI | Pass in a browser | Signed out with all network calls refused: written, kept, and still there after reopening |
| 7. Five prayer times | Pass in a browser | Fajr, Dhuhr, Asr, Maghrib and Isha, plus sunrise, all visible at 390 × 844. Sample times were used; the live source is blocked here |
| 8. Dark mode and accessibility | Done in code, needs a phone | Text contrast is at least 5.2 to 1 in light and dark. Controls have roles and names, and Reduce Motion is followed. VoiceOver and large text not tried |
| 9. Expo patch mismatches | Nothing to change | The branch is on SDK 58, not 54. Every Expo-managed version matches SDK 58's own list |
| 10. Tests and checks | Pass, two not runnable here | See below |

## Final run

| Check | Result |
| --- | --- |
| Tests | 167 passed, 1 skipped |
| Type checks, web and mobile | Pass |
| Mobile lint | 0 errors, 5 import-order warnings in test files |
| Expo Doctor | 18 of 20. The other two need Expo's servers, which are blocked here |
| iOS JavaScript export | Pass |

## Known and not changed

- AI on the live server refuses App Store sandbox buyers, so a test purchase will not unlock AI beyond the free five.
- The surah title is not shown on the lock screen while listening.
- The website still uses the older logo files in `public/brand`. The app's icons and splash match the final logo.
- No EAS build, push, merge or submission was made.
