# Research note: Duolingo retention and ethical mobile research

Source: user screen recordings 2026-12-26 12:23:34 (60.7 s) and 13:43:10 (53.73 s), showing the same @ayoships public Duolingo teardown. No audio transcription or independent app artifact verification.

## Evidence in the second recording
- 00:08: displayed Android package directory with a churn module; indicates a candidate retention-related subsystem, not a proven churn prediction algorithm.
- 00:15: code excerpt classifies app launch sources (shortcut, widget, notification, launcher); useful evidence of apparent entry-point instrumentation, not proof of every event being transmitted.
- 00:31: network fingerprint calculation involving gateway, DNS and network properties, including a hash, and a record with first/last seen days and day count. This suggests distinct network recognition; it does not establish location or household inference, purpose, retention period, or server-side use. Hashing is not a guarantee of anonymity.
- 00:38: displayed notification telemetry distinguishing ringer settings; no proof of actual notification delivery choices or collection frequency.
- 00:46: excerpt lists friend streak, streak protection/extension and leaderboard notification categories with cycling logic. Could be a selection mechanism; not evidence of individual preference prediction without following call sites and observing runtime behavior.

## Practical, original design for DeenNotes
- Measure only coarse app entry-source counts if the optional analytics design, privacy review and native-platform verification allow. Do not transmit notification text, prayer identity, network data, account IDs or precise location.
- Voluntary reminders, user-selected quiet hours, dismissible prompts, weekly reading summaries and plans that can be paused or resumed without loss or guilt.
- No network fingerprinting, inference of private routines, notification/ringer tracking, coercive streaks, or hidden notification targeting.
- Start with a rule-based, explicitly configurable experience; evaluate aggregate activation and retention using consented counts before adding complexity.

## Research workflow (tools are examples, not confirmed as Ayo's tools)
1. Static inspection of authorized Android builds: APK Analyzer and JADX. Decompiled Java-like output is an approximation, not original source. React Native JS/Hermes, native libraries and server-side logic require different analysis approaches.
2. Dynamic observation in an authorized test environment: Android Studio Network Inspector on your own debuggable app; record baseline and controlled user interactions with synthetic accounts. Never capture other people's data, bypass access controls or attempt to extract a private backend.
3. Trace data flow, feature flag conditions and call sites; distinguish code presence from execution, transmission, and causal effect. Repeat across versions where permitted.
4. Benchmark with source, version, OS, timestamp, claim, evidence, limitations and reproducible test. A/B hypotheses should protect user agency and avoid exploitative mechanics.
5. Practice first with DeenNotes (source available) or an open-source training app. No course or paid tooling required.

References for tool capabilities:
- https://github.com/skylot/jadx
- https://developer.android.com/studio/debug/apk-analyzer
- https://developer.android.com/studio/debug/network-profiler
