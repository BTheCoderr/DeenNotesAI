# Quran recitation playback — device QA notes

Production audio uses **`GET /api/quran/audio`** → Quran.com CDN URLs (`verses.quran.com`). Online streaming stays **free**; offline files use the existing Plus-gated cache (`getAudioCacheRow`).

## Automated regression

- `apps/mobile/src/lib/quran/quran-playback-policy.test.ts` — continuous advance, repeat ayah/surah, rate/repeat cycling.
- `apps/mobile/src/lib/quran/audio-cache.test.ts` — interrupted, short, empty and missing files, reciters kept apart, app folder moved.
- `apps/mobile/src/lib/quran/start-recitation.test.ts` — saved copy, fallback to streaming, one retry, timeout.
- `apps/mobile/src/lib/mobile-audio-coordinator.test.ts` — no overlap with khutbah playback or recording.
- `npm run mobile:typecheck` — `QuranPlaybackContext`, reader scroll sync, mini-player props.

## Verify on a physical iPhone (dev build, not Expo Go alone)

1. **Real URLs** — Play ayah 1:1 and 112:1; confirm audio plays (not silent / not timer-based).
2. **Continuous** — Listen through ayah N → N+1 without tapping; repeat off.
3. **Repeat ayah / surah** — Tap the player row, then Repeat; surah loops from last ayah to 1.
4. **Scroll sync** — Reader scrolls and highlights the playing ayah while auto-advancing.
5. **Speed** — 0.75× … 1.5× via mini-player; pitch-corrected speech.
6. **Background / lock screen** — `UIBackgroundModes: audio`; recitation continues; resume from mini-player after unlock.
7. **Interruptions** — Incoming call or Siri ducks/pauses; resume after call; Bluetooth headphone play/pause where OS allows.
8. **Offline cache** — With Plus surah audio saved, airplane mode plays cached ayah; an uncached ayah shows Try again and keeps its place.
9. **Reciter** — Change reciter in Settings, Recitation; new plays use selected id (Quran.com resource).
10. **Lock screen metadata** — surah title is not shown on the lock screen yet (`expo-audio` supports it; not wired up).

Expo Go does not fully represent background-audio entitlements; use an iOS development build matching `app.config.js` / `app.json`.