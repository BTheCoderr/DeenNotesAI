# Free Ramadan preparation and Quran continuity

New screen: /ramadan-prep, accessible from Today when Ramadan preparation is enabled and Hijri & Ramadan settings for free and existing subscribers. Select/remove Quran, Salah planning and reflection areas. Optional reading minutes and reading window; no automated timer or notifications. Direct links to existing tools, explicit reset with confirmation. Persist only on-device, not sent to product analytics. No calendar dates or fasting/health guidance. Existing paid timetable and offline audio entitlements unchanged.

Today Resume now passes the saved ayah to the existing continueReading mode, matching Quran tab behavior; no saved position opens the Quran list. Reader tags cached chapter and resume state with chapter ID and cancels abandoned reads, avoiding cross-chapter async state bleed.

TestFlight matrix:
- Free and premium users open plan; selecting/removing areas, selecting/deselecting minutes/windows, navigating back, app restart and reset; verify no paywall on preparation.
- Offline plan persistence and failure recovery; no new notification scheduling or product events with plan content.
- Bookmark a verse, return to Today and Resume; verify correct chapter and first visible ayah including after rapid chapter switches and offline cached reading. Verify normal full-surah access from list and existing guided reading modes.
- Check screen transitions, text sizing, VoiceOver, dark/bright system settings and iPhone safe areas. Full CI and real-device QA before release.
