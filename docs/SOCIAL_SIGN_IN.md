# Apple and Google sign-in

Both are free. The app shows a button only when Supabase's public settings (`/auth/v1/settings`) say that provider is on, so nothing appears until the setup below is done.

## How it works
- **Apple** uses the iPhone's own sheet. The identity token goes to Supabase with a one-time nonce. No Apple key or secret is needed for the app.
- **Google** opens in the system's sign-in browser and returns to `deennotes://auth`. The app and the website share one Google client of type Web application.
- **Same email, same account.** Supabase adds a new sign-in to the account that already has that email, and removes any unconfirmed sign-in from it. An Apple address made by Hide My Email never matches, so it opens a separate account. The sign-in page says to choose Share My Email.
- **Confirm email** must be on. The app and the website hide both buttons while it is off. With it off, someone could register another person's address first, and that person's later Apple or Google sign-in would join the same account.

## Setup
1. Google Cloud: a Web application client with the redirect address `https://<project>.supabase.co/auth/v1/callback`, and the app published to production.
2. Supabase, Google provider: the client ID and secret.
3. Supabase, Apple provider: `io.deennotes.app` under Client IDs, no secret.
4. Supabase, Redirect URLs: `deennotes://auth` and `https://deennotesai.netlify.app/auth/callback`.

## Before the next iPhone build
`usesAppleSignIn` adds an entitlement. The App ID `io.deennotes.app` needs Sign in with Apple turned on, and the provisioning profile must be made again after that. Check both before starting a build, or it can fail at signing.

## Deleting an account
Apple allows deletion without a stored token if the person is told how to remove the app themselves (TN3194). The app says so after deletion. Revoking it for them needs a Sign in with Apple key on the server, which is not set up.

## Website
Apple on the website needs a Services ID, a key and a secret that Supabase's docs say must be remade every six months. It is left out for now. When it is added, put the Services ID first in Supabase's Client IDs.
