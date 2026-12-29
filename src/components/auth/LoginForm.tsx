"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { ProviderButtons } from "@/components/auth/ProviderButtons";
import { authLink, FormError, PasswordField, SubmitButton, TextField } from "@/components/form-fields";
import { authMessage } from "@/lib/auth-messages";
import { safeAppPath } from "@/lib/safe-app-path";
import { createClient } from "@/lib/supabase/client";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requested = searchParams.get("next");
  const openedElsewhere = searchParams.get("notice") === "opened-elsewhere";
  const providerFailed = searchParams.get("error") === "provider";
  const linkFailed = searchParams.get("error") === "auth";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { error: refused } = await createClient().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (refused) {
        setError(authMessage(refused));
        setLoading(false);
        return;
      }
    } catch {
      setError(authMessage({}));
      setLoading(false);
      return;
    }
    router.replace(safeAppPath(requested));
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {openedElsewhere && !error ? (
        <p role="status" className="border-l-2 border-accent pl-4 leading-relaxed text-ink">
          If you were confirming your email, that’s done. Sign in to continue. If you were
          resetting your password, open the link in the browser where you asked for it.
        </p>
      ) : null}
      {providerFailed && !error ? (
        <FormError>Sign-in wasn’t finished. Try again, or use your email and password.</FormError>
      ) : null}
      {linkFailed && !error ? (
        <FormError>
          We couldn’t finish with that link. If you were confirming your email, it may already be
          done, so try signing in. If you were resetting your password, ask for a new link.
        </FormError>
      ) : null}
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
        autoComplete="current-password"
        required
        value={password}
        onChange={setPassword}
      />
      {error ? <FormError>{error}</FormError> : null}
      <SubmitButton busy={loading}>{loading ? "Signing in…" : "Sign in"}</SubmitButton>
      <p className="text-center">
        <Link href="/forgot-password" className={authLink}>
          Forgot your password?
        </Link>
      </p>
      <ProviderButtons next={safeAppPath(requested)} />
      <p className="border-t border-line pt-5 text-center text-muted">
        New here?{" "}
        <Link
          href={requested ? `/signup?next=${encodeURIComponent(safeAppPath(requested))}` : "/signup"}
          className={authLink}
        >
          Create a free account
        </Link>
      </p>
    </form>
  );
}
