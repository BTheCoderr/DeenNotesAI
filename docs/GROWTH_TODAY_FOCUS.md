# Today focus and preparation update

Implemented: free optional daily focus (Quran, Salah planning, reflection), explicit Ramadan-preparation copy switch, persistent local-only preference, direct navigation to existing features. No AI calls, new dependencies, telemetry, dates, new paywall or subscription changes. No inferred religious behavior or scoring. The existing paid Ramadan timetable is unchanged. Today brings the prayer information and resume reading above secondary content; removes the consecutive-app-open flame counter from the header but retains the visit history strip. Fixes weekly calendar date recomputation at midnight.

## Verify on iPhone
- New install: skip or finish onboarding; choose a focus, use each action; clear and change focus; toggle preparation; restart and confirm saved settings.
- Offline: preference selection and navigation remain available; existing online-only screens still show their own availability states. Storage failure shows an error and retains old preference.
- Reopen across midnight: weekly calendar displays the new day; no loss prompt.
- Confirm long accessibility text, Dynamic Type, VoiceOver labels, no layout clipping and no inadvertent premium prompt. Existing paid features and purchase paths are unchanged.
- No network event must contain preference/faith content. Account deletion already clears AsyncStorage.

This is a first preparation step, not a full Ramadan calendar or Quran completion planner. Do not publish until CI and device QA.
