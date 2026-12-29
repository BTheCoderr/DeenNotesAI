/** Where Supabase sends the browser back to. It must be on the project's list of allowed redirect addresses. */
export const SOCIAL_REDIRECT_URL = "deennotes://auth";

export type SocialProviders = { apple: boolean; google: boolean };
export const NO_SOCIAL_PROVIDERS: SocialProviders = { apple: false, google: false };

/**
 * Which providers are turned on, from Supabase's public settings. Anything unexpected counts as off.
 * Both stay off while new emails are accepted without confirmation: someone could then register another
 * person's address, and that person's Apple or Google sign-in would join the same account.
 */
export function socialProvidersFrom(settings: unknown): SocialProviders {
  const { external, mailer_autoconfirm } = (settings ?? {}) as { external?: Record<string, unknown>; mailer_autoconfirm?: unknown };
  if (mailer_autoconfirm !== false) return NO_SOCIAL_PROVIDERS;
  return { apple: external?.apple === true, google: external?.google === true };
}

export type SocialReturn =
  | { kind: "session"; access_token: string; refresh_token: string }
  | { kind: "cancelled" }
  | { kind: "failed" };

/** Reads what came back in the address after signing in with Google. */
export function readSocialReturn(url: string): SocialReturn {
  if (url !== SOCIAL_REDIRECT_URL && !/^deennotes:\/\/auth\/?[?#]/.test(url)) return { kind: "failed" };
  const [beforeHash, hash = ""] = url.split("#", 2);
  const values = new URLSearchParams(hash);
  const query = new URLSearchParams(beforeHash.split("?", 2)[1] ?? "");
  const error = values.get("error") ?? query.get("error");
  if (error) return { kind: error === "access_denied" ? "cancelled" : "failed" };
  const access_token = values.get("access_token");
  const refresh_token = values.get("refresh_token");
  return access_token && refresh_token ? { kind: "session", access_token, refresh_token } : { kind: "failed" };
}

/** Apple and Google use the same step for new and returning people. An account made moments ago is new. */
export function isNewAccount(user: { created_at?: string; last_sign_in_at?: string } | null | undefined): boolean {
  const made = Date.parse(user?.created_at ?? "");
  const signedIn = Date.parse(user?.last_sign_in_at ?? "");
  return Math.abs(signedIn - made) < 60_000;
}

/** True when the account was opened with Apple, even if it also has a password. */
export function usesApple(user: { app_metadata?: { provider?: string; providers?: unknown }; identities?: { provider: string }[] | null } | null | undefined): boolean {
  const providers = user?.app_metadata?.providers;
  return user?.app_metadata?.provider === "apple"
    || (Array.isArray(providers) && providers.includes("apple"))
    || !!user?.identities?.some((identity) => identity.provider === "apple");
}
