# Changelog

Notable DeenNotes AI changes are tracked here alongside the App Store release history.

## [1.1.0] - Release candidate, not in the App Store

### New

- The Mihrab design across the app, on iPhone and iPad
- Ten guided journeys, with a page for each on the website
- Reflections beside an ayah, folders, topics and links between notes
- Khutbah Studio with markers, notes and playback
- Ramadan companion, rest mode and Lock Screen countdowns
- A next prayer widget for the Home Screen and Lock Screen

### Fixed

- A recording that was interrupted or could not be filed is kept and filed later
- One unreadable entry no longer hides a whole list of recordings or notes
- Older recordings and notes made as a guest can be brought into an account, and none are skipped silently
- Unfinished writing stays with its ayah, recording and account
- Rest mode, Plus and local data follow the signed-in account, and leave with it when the account is deleted
- Plus is only confirmed once the App Store says it is on
- One reminder on Friday at midday, not two
- Tafsirs that never opened are no longer offered

## [1.0.4] - Current production release

### Product

- Salah Planner improvements
- beginner-friendly Learning Mode
- Quran reading and audio experience improvements
- prayer and reminder experience improvements
- khutbah / reminder recording improvements
- ongoing reliability and polish across the mobile experience

### Platform

- Expo / React Native mobile client
- Supabase-backed authenticated account data with RLS
- RevenueCat-backed iOS subscriptions
- Next.js web companion and API
- pluggable AI-provider architecture

## Earlier releases

Earlier production versions predate this repository changelog. Their exact historical notes should be sourced from the App Store release record rather than reconstructed from memory.

## Changelog policy

New production releases should add a dated entry before or alongside release work. Keep user-facing product changes separate from infrastructure/security changes where practical.
