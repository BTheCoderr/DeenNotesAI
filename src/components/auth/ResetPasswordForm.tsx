"use client";

import { useState } from "react";
import Link from "next/link";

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
      <div className="space-y-4 rounded-2xl border border-black/5 bg-surface p-6 shadow-card" role="status">
        <p className="text-ink">Your new password is saved. You can go back to the app and sign in.</p>
        <Link href="/app" className="text-accent font-medium hover:underline">
          Continue on the website
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-black/5 bg-surface p-6 shadow-card">
      <div>
        <label htmlFor="new-password" className="block text-sm font-medium text-ink mb-1.5">
          New password
        </label>
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-black/10 bg-background px-3 py-2.5 text-ink outline-none focus:ring-2 focus:ring-accent/30"
        />
        <p className="mt-1 text-xs text-muted">At least 8 characters.</p>
      </div>
      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}{" "}
          <Link href="/forgot-password" className="underline">
            Get a new link
          </Link>
        </p>
      ) : null}
      <button type="submit" disabled={saving} className="w-full rounded-full bg-accent text-white font-semibold py-3 hover:bg-accent-hover disabled:opacity-60 transition-colors">
        {saving ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
