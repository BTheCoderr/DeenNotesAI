# AI spending controls

This change affects web and mobile. Prepare the server before releasing the new client. No production operations are performed by this patch.

1. In a disposable Supabase project with previous migrations applied, apply 20261227000000_ai_generation_budget.sql. Verify the grants and the two RPCs. Only the server service role may call them.
2. On the server configure SUPABASE_SECRET_KEY (or the older SUPABASE_SERVICE_ROLE_KEY), REVENUECAT_V1_SECRET_KEY (RevenueCat v1 secret for the app project) and REVENUECAT_PREMIUM_ENTITLEMENT (must match the mobile entitlement identifier, default DeenNotes AI Pro). Never put secrets in Expo or NEXT_PUBLIC variables. Keep existing Supabase and AI provider configuration.
3. Set AI_DAILY_REQUEST_CAP to a positive whole number only after approving a budget. Missing, zero or malformed values pause AI before any provider call. The cap is shared across all accounts and subscriptions per UTC day. It counts reservations, not dollars. Set provider billing limits separately. Only on an isolated Netlify deploy preview, branch deploy or dev backend with a separate budget may REVENUECAT_ALLOW_SANDBOX=true be enabled for sandbox purchases. Leave unset on production.
4. Test a free account, paid purchase, expiry, refund, restoration, provider failure and storage failure before shipping. Verify entitlement naming against an actual RevenueCat response. Unsupported or unverifiable subscriptions fail closed. On the production API a sandbox subscription, including TestFlight and App Review, counts as a free account with five AI uses. It never grants Plus AI. Check older app versions against the new API before rollout.
5. Run npm test. The SQL suite needs PostgreSQL server binaries on a non-root host with pg_config. It creates a disposable cluster on a private Unix socket. A skipped SQL test is not a pass.

## Accounting

Five saved free generations per authenticated account from rollout. Preexisting device counters are not imported because prior paid and free calls cannot be reliably distinguished. Paid requests do not debit free credits. Deleting a note does not restore credits. Deleting an account removes its counter. The daily global count survives account deletion and contains no identifiers. Manual notes do not consume AI credits.

One pending generation per user, ten seconds between starts, three minute expiry for abandoned reservations. AI inputs are capped at 24,000 trimmed characters and output at 4,096 tokens. SDK retries are disabled. Failed calls and failed saves still consume daily capacity. When a response is lost, check the library before submitting again.

## Pause and rollback

Set AI_DAILY_REQUEST_CAP=0 and activate the new configuration to block new provider requests. In-flight work can still finish. Keep ledger data and grants intact. Restoring a server without these controls removes enforcement.
