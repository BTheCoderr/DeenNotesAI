# Research note: TikTok teardown (Ayo Omolewa / @ayoships)

Source: user-provided public Instagram screen recording dated December 26, 2026, 12:48:01, duration 91.93 s. Visual samples only; no audio transcription or independent capture verification.

| Approx. time | Visible evidence | Confidence and limitation |
| --- | --- | --- |
| 13s | Cached For You video metadata: rec_skip, rec_finish, rec_like_model_score, rec_click_comment_model_score, rec_follow, rec_staytime | Creator-displayed excerpt; suggests multiple prediction targets, not verified model weights, semantics, calibration or ranking formula. |
| 27s | File paths under client_ai, including playtime_ml, smart_video_prerender and smart_live_preview_pre_stream | Suggestive of client-side components; does not establish all models execute locally or their actual behavior. |
| 40s | Creator-displayed POST /aweme/v2/feed/ snippet includes battery_pct, is_charge, screen_brightness and is_mute | Reported capture, not independently reproduced. Presence of fields does not prove they affect content ranking. |
| 67s | Two feed examples and caption about an emergency batch | Illustrative; fallback behavior and trigger unverified. |
| 80s | SmartIdleDetectionServiceImpl and fields enhance_drowsy, sleep_state, cur_har_last_status | Names suggest idle/activity-related logic; no proof of posture detection, fatigue inference accuracy or targeting. |

## DeenNotes application (original design, not a TikTok clone)
- Multi-objective ranking is a useful generic principle, but our utility targets should be task completion, explicit relevance and user control, not dwell time, compulsion or worship frequency scoring.
- A transparent on-device Today card planner may prioritize the user's explicit pinned feature, voluntary reminder schedule and recent locally saved navigation destination (only if enabled). Do not send religious preferences, prayer observance, scripture activity or personal contents to analytics.
- Cache the last safe render of Today and provide local offline fallbacks for available reading content, respecting existing offline settings. Never fabricate prayer times or religious text. Show stale timestamps and distinguish unavailable from cached data.
- Respect the user's chosen quiet hours, avoid wake-up / sleep-state inference, and do not collect battery, brightness, motion, posture, or background activity to personalize content.
- Evaluate time to first useful screen, crash-free sessions, opt-in generic activation count and explicit feedback before introducing any recommendation model. No feature implementation or data collection from this note; hypotheses only.

No vendor subscription, protected source code reproduction or additional data collection required.
