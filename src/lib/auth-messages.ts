/** Plain-language versions of Supabase sign-in errors. */

type AuthProblem = { code?: string; status?: number; name?: string; message?: string };

/**
 * With email confirmation on, signing up again with a used email looks like a
 * success, but no email is sent. An empty identities list is the only sign.
 */
export function alreadyHasAccount(user: { identities?: unknown[] | null } | null): boolean {
  return Array.isArray(user?.identities) && user.identities.length === 0;
}

export function authMessage(error: AuthProblem): string {
  switch (error.code) {
    case "invalid_credentials":
      return "That email and password don’t match. Check them, or reset your password.";
    case "email_not_confirmed":
      return "Confirm your email first. Open the link we sent you, then sign in.";
    case "user_already_exists":
    case "email_exists":
      return "There is already an account with this email. Sign in instead.";
    case "weak_password":
      return "Choose a longer or less common password.";
    case "email_address_invalid":
    case "validation_failed":
      return "Check the email address and try again.";
    case "over_email_send_rate_limit":
      return "We can’t send any more emails right now. Please try again in an hour.";
    case "over_request_rate_limit":
      return "Too many tries just now. Wait a few minutes and try again.";
    case "signup_disabled":
      return "New accounts are paused right now. Please try again later.";
  }
  if (error.status === 429) return "Too many tries just now. Wait a few minutes and try again.";
  if (error.name === "AuthRetryableFetchError" || !error.status) {
    return "We couldn’t connect. Check your internet and try again.";
  }
  return "Something went wrong on our side. Please try again.";
}
