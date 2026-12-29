# Isolated sandbox AI testing (mobile + production API)

Production `/api/generate-note` keeps **sandbox RevenueCat subscriptions blocked** unless the server explicitly opts in.

## Behaviour

- Sandbox IAP on a **production** Netlify deploy → `503` with code **`AI_SUBSCRIPTION_VERIFY`** and a calm message; the user’s draft text remains on device.
- Local / deploy-preview / branch deploy can set `REVENUECAT_ALLOW_SANDBOX=true` with `CONTEXT=dev` (see `src/lib/ai/generation-budget.ts`) for Apple review or isolated QA.

## Mobile

The compose flow surfaces `GenerationError` for `AI_SUBSCRIPTION_VERIFY` like other AI errors — no silent failure.

Do not change RevenueCat dashboard copy from the repository; hosted paywall text stays in RevenueCat.