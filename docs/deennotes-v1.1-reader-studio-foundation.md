# DeenNotes v1.1 reader and recording foundation

Based on user-supplied original concepts and source audit of PR 14 at ca43fd1. This is a limited, offline-first improvement; not a full implementation of the mockups.

- Reader: use verse numbers from the displayed payload, restore a saved reading position once after layout (unless the user has started scrolling); offer an explicit return button. Reader remounts when chapter or range changes. Keep source Arabic and translation, enlarge Arabic and use RTL for alternate script. Preview selected ayah in a dismissible sheet; continue to the existing account-based reflection composer. No simulated local save or invented tafsir.
- AI schema: check actual per-surah verse counts already in repository. This only establishes reference existence, not whether a quotation or interpretation is supported. Impossible references fail schema validation rather than being marked verified.
- Recording: show actual recording state and elapsed time rather than placeholder waveform. Keep foreground-only and existing supported pause behavior. Guard duplicate starts and handle microphone setup failures. Player handles unavailable audio, retry, seek/skip failures, load/unload lifecycle and progress bounds. No change to recording entitlement or upload behavior.
- No transcription, new services, subscriptions, dependency changes, paid requests, production settings or secrets.

## Physical iPhone acceptance before merge
1. Open a full surah with a prior saved ayah; confirm native scroll targets it once, explicit Return button works, manual scrolling is respected, range mode starts at its first ayah, switching chapters never uses old offsets, and offline/cache refresh does not jump unexpectedly.
2. Inspect Arabic shaping, diacritics and line wrapping on short and long ayahs, Dynamic Type, VoiceOver and dark/light settings. Verify sheet uses selected verse from source, correct translation label (when available), closes without navigation, and composer receives correct surah/ayah. Existing save/sign-in behavior unchanged.
3. Start, deny permission, retry, rapid tap, leave during setup, stop/save and reopen; confirm no orphan recording after leaving. Foreground record only; do not assume background or pause on iOS.
4. Play valid recording, seek and skip, finish and replay, replace/open another recording, test missing audio file and retry. Confirm no note deletion or raw URI in displayed errors.
5. Run all CI and TestFlight checks. Defer virtualization, licensed Arabic font, per-ayah tafsir, fully local reflection editor, real metering and background capture until independently validated. Transcription must be explicitly opted in and cost bounded; verified verse text and claim attribution must be separate.
