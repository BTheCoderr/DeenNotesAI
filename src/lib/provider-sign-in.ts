import { safeAppPath } from "./safe-app-path";

export type Provider = "google" | "apple";

/**
 * Apple can be switched on in Supabase for the iPhone app alone, which leaves the
 * website's Apple sign-in without the Services ID and secret it needs. Set this
 * once those exist. The secret expires every six months.
 */
const appleReadyOnWeb = process.env.NEXT_PUBLIC_APPLE_WEB_SIGN_IN === "true";

/**
 * Which buttons to show, from Supabase's public `/auth/v1/settings` answer.
 *
 * None while "Confirm email" is off: Supabase joins accounts by email, so someone
 * could register another person's address first and share the account they later
 * open with Google or Apple.
 */
export function providersFrom(settings: unknown, appleOnWeb = appleReadyOnWeb): Provider[] {
  const answer = settings as {
    external?: Record<string, unknown>;
    mailer_autoconfirm?: unknown;
  } | null;
  if (answer?.mailer_autoconfirm !== false) return [];
  const { external } = answer;
  const on: Provider[] = [];
  if (external?.apple === true && appleOnWeb) on.push("apple");
  if (external?.google === true) on.push("google");
  return on;
}

/** Carries what the callback needs, because Supabase only allows listed return addresses. */
export const PENDING_COOKIE = "dn_provider_sign_in";

type Pending = { next: string; emailUpdates: boolean };

export function pendingValue({ next, emailUpdates }: Pending): string {
  return encodeURIComponent(JSON.stringify({ next, emailUpdates }));
}

/** Null when no provider sign-in was started here. The cookie is untrusted input. */
export function readPending(value: string | undefined): Pending | null {
  if (!value) return null;
  try {
    const text = value.startsWith("%") ? decodeURIComponent(value) : value;
    const raw = JSON.parse(text) as { next?: unknown; emailUpdates?: unknown };
    return {
      next: safeAppPath(typeof raw.next === "string" ? raw.next : null),
      emailUpdates: raw.emailUpdates === true,
    };
  } catch {
    return { next: safeAppPath(null), emailUpdates: false };
  }
}
