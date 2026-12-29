export const PASSWORD_MIN = 8;

/** What is missing before the form can be sent, or null when it is ready. */
export function accountFormProblem(mode: "signIn" | "create", email: string, password: string): string | null {
  if (!email.trim() || !password.trim()) return "Enter your email and password.";
  if (mode === "create" && !/^\S+@\S+\.\S+$/.test(email.trim())) return "That email does not look complete.";
  if (mode === "create" && password.trim().length < PASSWORD_MIN) return `Choose a password with at least ${PASSWORD_MIN} characters.`;
  return null;
}

/**
 * Supabase answers a sign-up for an address that already has an account as if it
 * worked, but sends no email. The only sign is a user with no identities.
 */
export function alreadyHasAccount(user: { identities?: unknown[] | null } | null | undefined): boolean {
  return Array.isArray(user?.identities) && user.identities.length === 0;
}

/** Plain words for what went wrong. Network and server messages are never shown as they come. */
export function accountErrorText(error: unknown): string {
  const { name, status, code } = (error ?? {}) as { name?: string; status?: number; code?: string };
  if (name === "AuthRetryableFetchError" || !status) return "This needs a connection. Check yours and try again.";
  if (code === "invalid_credentials") return "That email and password do not match.";
  if (code === "email_not_confirmed") return "Confirm your email first. The link is in the message we sent you.";
  if (code === "user_already_exists" || code === "email_exists") return "There is already an account with that email. Sign in instead.";
  if (code === "weak_password") return "Choose a longer or less common password.";
  if (code === "email_address_invalid") return "That email address was not accepted.";
  if (status === 429) return "Too many tries for now. Wait a little and try again.";
  return "That did not work. Please try again in a moment.";
}
