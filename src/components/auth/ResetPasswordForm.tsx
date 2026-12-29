"use client";

import { useState } from "react";
import Link from "next/link";

import { authLink, FormError, PasswordField, SubmitButton } from "@/components/auth/fields";
import { createClient } from "@/lib/supabase/client";

export function ResetPasswordForm() {
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const next = password.trim();
    if (next.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setError("This link has expired. Ask for a new one.");
        return;
      }
      const { error: refused } = await supabase.auth.updateUser({ password: next });
      if (!refused) setSaved(true);
      else if (refused.code === "same_password") setError("Choose a password you have not used here before.");
      else if (refused.code === "weak_password") setError("Choose a longer or less common password.");
      else setError("The password was not changed. Please try again.");
    } catch {
      setError("The password was not changed. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (saved) {
    return (
      <div className="space-y-4 border-t border-line pt-6" role="status">
        <p className="leading-relaxed text-ink">
          Your new password is saved. You can go back to the app and sign in.
        </p>
        <Link href="/app" className={authLink}>
          Continue on the website
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <PasswordField
        label="New password"
        hint="At least 8 characters."
        autoComplete="new-password"
        required
        minLength={8}
        value={password}
        onChange={setPassword}
      />
      {error ? (
        <FormError>
          {error}{" "}
          <Link href="/forgot-password" className="underline">
            Get a new link
          </Link>
        </FormError>
      ) : null}
      <SubmitButton busy={saving}>{saving ? "Saving…" : "Save new password"}</SubmitButton>
    </form>
  );
}
