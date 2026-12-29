# Competitive UI audit: implementation decisions

Source: user-provided summary of Grok audit and three original concept mockups (Today, ayah reflection, khutbah). Full underlying report and raw competitor evidence were not provided, so competitive claims and KPI projections remain unverified. Mockups are design intent, not actual app captures.

## Today pass
- Use DeenNotes existing emerald/stone brand and native components; greeting and date derived from device locale, not sample data.
- Single compact next-prayer summary; never show countdown for missing or expired timestamp; keep schedule, reminders and retry accessible. Existing server-based prayer engine is unchanged; automatic refresh on expiry once per timestamp. No Live Activity claim.
- Three routine actions: Quran resume, reflection, Salah planner. Distinct action buttons and manual, optional checkbox states; none prechecked, no completion inferred from navigation. Marked state resets by local day, stored only on device; no analytics, score or streak pressure. All three remain usable with storage failure.
- Free Ramadan preparation direct link; optional daily focus, daily ayah and visit strip under More for today. Existing notes, recording, Quran and prayer tabs remain reachable. No subscription or account wall changes.
- Removed duplicate Today prayer card and moved secondary widgets behind a disclosure. Existing dedicated feature routes remain unchanged.

## Deferred by design
- Three-step onboarding: requires coordinated mobile/web contract and analytics step schema change; guest reading/prayer and save behavior must be tested before promising local notes universally.
- Navigation: retain existing five-tab contract until device navigation audit; no separate tab bar on recording detail. Do not lift mockup's contradictory tab bar.
- Quran reflection sheet: re-use verified verse source and translation metadata; do not create new AI/tafsir attribution without source and passage verification. Mockup scripture must not be used as source text.
- Khutbah Studio: local recording and reflection route already exist; transcription cost, consent, citation verification, access and privacy are blockers to automatic transcript/summaries. No invented transcript or citations. Use a source-verified and opt-in design.
- On-device prayer calculation: requires validated method, school, timezone, DST, location and offline parity. No replacement in this pass.
- App Store screenshots and KPI lift remain unverified until device QA/real measurements.

## Device acceptance
Check initial empty circles, independent action navigation vs manual toggles, repeat and undo, midnight rollover, app resume, offline/error recovery, expired prayer times and timezone behavior, no sensitive outbound events, all existing features reachable, VoiceOver/Dynamic Type, iPhone safe areas and back navigation. No merge or Apple submission until reviewed.
