"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { ProviderButtons } from "@/components/auth/ProviderButtons";
import { authLink, CheckboxField, FormError, PasswordField, SubmitButton, TextField } from "@/components/form-fields";
import { alreadyHasAccount, authMessage } from "@/lib/auth-messages";
import { EMAIL_UPDATES_LABEL, emailUpdatesData } from "@/lib/email-updates";
import { safeAppPath } from "@/lib/safe-app-path";
import { createClient } from "@/lib/supabase/client";

export function SignupForm() {
  const router = useRouter();
  const next = safeAppPath(useSearchParams().get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailUpdates, setEmailUpdates] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [taken, setTaken] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setTaken(false);
    const address = email.trim();
    try {
      const { data, error: refused } = await createClient().auth.signUp({
        email: address,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: emailUpdatesData(emailUpdates),
        },
      });
      if (refused?.code === "user_already_exists" || refused?.code === "email_exists") {
        setTaken(true);
        return;
      }
      if (refused) {
        setError(authMessage(refused));
        return;
      }
      if (!data.session) {
        if (alreadyHasAccount(data.user)) {
          setTaken(true);
          return;
        }
        setSentTo(address);
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setError(authMessage({}));
    } finally {
      setLoading(false);
    }
  }

  if (sentTo) return <CheckEmail email={sentTo} onChange={() => setSentTo(null)} />;

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={setEmail}
      />
      <PasswordField
        label="Password"
        hint="At least 8 characters."
        autoComplete="new-password"
        required
        minLength={8}
        value={password}
        onChange={setPassword}
      />
      <CheckboxField
        label={EMAIL_UPDATES_LABEL}
        checked={emailUpdates}
        onChange={setEmailUpdates}
      />
      {error ? <FormError>{error}</FormError> : null}
      {taken ? (
        <FormError>
          There is already an account with this email.{" "}
          <Link href={`/login?next=${encodeURIComponent(next)}`} className={authLink}>
            Sign in
          </Link>{" "}
          or{" "}
          <Link href="/forgot-password" className={authLink}>
            reset your password
          </Link>
          .
        </FormError>
      ) : null}
      <SubmitButton busy={loading}>
        {loading ? "Creating your account…" : "Create free account"}
      </SubmitButton>
      <ProviderButtons next={next} emailUpdates={emailUpdates} />
      <p className="text-center text-sm leading-relaxed text-muted">
        By creating an account you agree to the{" "}
        <Link href="/terms" className={authLink}>
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className={authLink}>
          Privacy policy
        </Link>
        .
      </p>
      <p className="border-t border-line pt-5 text-center text-muted">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className={authLink}>
          Sign in
        </Link>
      </p>
    </form>
  );
}

function CheckEmail({ email, onChange }: { email: string; onChange: () => void }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    setState("sending");
    setError(null);
    try {
      const { error: refused } = await createClient().auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (refused) {
        setError(authMessage(refused));
        setState("idle");
        return;
      }
      setState("sent");
    } catch {
      setError(authMessage({}));
      setState("idle");
    }
  }

  return (
    <div className="space-y-5 border-t border-line pt-6">
      <div role="status" className="space-y-3">
        <h2 className="font-display text-2xl text-ink">Check your email</h2>
        <p className="leading-relaxed text-ink">
          Open the link we sent to <strong className="break-words font-semibold">{email}</strong> to
          finish. If it isn’t there in a few minutes, look in your spam folder.
        </p>
      </div>
      {error ? <FormError>{error}</FormError> : null}
      <div className="flex flex-wrap gap-x-6">
        <button
          type="button"
          onClick={() => void resend()}
          disabled={state !== "idle"}
          className={`min-h-[44px] ${authLink} disabled:text-muted disabled:no-underline`}
        >
          {state === "sent" ? "Sent again" : state === "sending" ? "Sending…" : "Send it again"}
        </button>
        <button type="button" onClick={onChange} className={`min-h-[44px] ${authLink}`}>
          Use a different email
        </button>
      </div>
    </div>
  );
}
