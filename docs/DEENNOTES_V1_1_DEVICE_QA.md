# DeenNotes V1.1 device QA

This checklist is for a physical iPhone. Expo Go can preview most JavaScript screens. Live Activities, App Store purchases, and Lock Screen presentation cannot be verified in Expo Go.

Do not treat a simulator or Expo Go pass as production evidence.

## Preview

1. Keep DeenNotes Metro on port 8082.
2. Leave any other Metro process on 8081 alone.
3. Open Expo Go and connect to the DeenNotes bundler on 8082.
4. Live Activities need a later development build. That build was not created in this pass.

## Navigation

- [ ] Reflect, Today, Create, Quran, and Prayer are the only bottom items.
- [ ] Create opens the creation sheet and does not become a selected tab.
- [ ] The settings gear on Reflect, Today, Quran, and Prayer opens the matching quick settings sheet.
- [ ] Settings shows the title and a persistent Done action.
- [ ] Done returns to the originating screen.
- [ ] A settings deep link with no history returns to Today.
- [ ] Prayer and Quran keep the last selected segment after leaving the tab.
- [ ] Unsaved compose text is still present after leaving and returning.
- [ ] Every secondary screen has Back, Close, or Done.
- [ ] The floating blue gear, if visible, is Expo Go tooling rather than a second app settings control.

## Quick settings and Settings

- [ ] Today, Reflect, Quran, and Prayer sheets show the requested groups.
- [ ] Changing reciter, appearance, or calculation method updates the rest of the app immediately.
- [ ] Search finds aliases such as “reciter”, “lock screen”, and “reset”.
- [ ] Recent shortcuts show at most three items.
- [ ] Reset personalization restores Today defaults for the current account only.
- [ ] Guest and signed-in accounts do not share new personalization or dashboard keys.

## Today and Ramadan

- [ ] Today sections can be hidden, restored, reordered with buttons, and reset.
- [ ] Hidden sections do not leave empty cards.
- [ ] Ramadan companion is available without Plus.
- [ ] Before Ramadan, the countdown uses local prayer timestamps and shows the moon-sighting note.
- [ ] During Ramadan, the countdown switches at Fajr and Maghrib.
- [ ] Last ten nights copy does not claim certainty about Laylat al-Qadr.
- [ ] Rest mode does not pressure fasting or worship logging.
- [ ] Development date previews appear only in a development bundle and can show before, during, last ten, Eid, post-Ramadan, and next preparation.
- [ ] Changing city, timezone, or Hijri adjustment refreshes the companion.

## Live Activities

- [ ] Expo Go explains that Lock Screen countdowns need the iPhone app.
- [ ] On a development build, Settings → Notifications and Live Activities defaults all countdowns off.
- [ ] Start is refused when the target is more than eight hours away or already passed.
- [ ] A second start does not create a duplicate activity.
- [ ] Lock Screen and Dynamic Island show the Mihrab mark, native countdown, and local time.
- [ ] No reflection, dua, or note text appears on the Lock Screen.
- [ ] The development two-minute preview is absent from a production build.
- [ ] Foreground return reconciles an expired activity.

## Subscriptions

- [ ] No full-screen paywall appears in the first session.
- [ ] Explicit Plus actions remain reachable.
- [ ] Active subscribers are not promoted.
- [ ] Unknown membership is not described as free.
- [ ] Reading, playback, recording, prayer, Qibla, and composition are not interrupted by an unsolicited invitation.
- [ ] Prices come from the store, not from hardcoded values.
- [ ] Trial wording appears only when the store returns an introductory offer.
- [ ] Restore, manage, terms, privacy, and close are visible.
- [ ] Expo Go with an App Store key explains that purchases are unavailable.

## AI and drafts

- [ ] Personal quota exhaustion can explain Plus without claiming unlimited AI.
- [ ] Shared daily capacity exhaustion does not show an upgrade prompt.
- [ ] The draft remains, and Save as a personal note is available.
- [ ] AI consent can be granted and withdrawn in Settings.

## Audio and recording

- [ ] Surah and ayah playback, pause, resume, previous, next, repeat, and speed.
- [ ] Reciter change and highlight follow playback.
- [ ] Offline cache miss recovers without losing the reading place.
- [ ] Quran audio and khutbah recording do not play over each other.
- [ ] Guest recordings, account switch, and account deletion cleanup.
- [ ] Background playback and interruptions on a locked phone.

## Accessibility and layout

Test 375×667, 390×844, 393×852, and 430×932.

- [ ] Light and dark mode.
- [ ] Dynamic Type.
- [ ] VoiceOver labels on gear, Done, Back, and countdown actions.
- [ ] Reduce Motion.
- [ ] Arabic diacritics are not clipped.
- [ ] Safe areas and keyboard avoidance on compose and settings search.
- [ ] Content is not hidden under the tab bar.

## Analytics

- [ ] With consent off, no product metrics are sent.
- [ ] With consent on, paywall events contain only generic categories.
- [ ] Quran history, prayer behavior, notes, duas, recordings, intentions, and precise location are absent.
