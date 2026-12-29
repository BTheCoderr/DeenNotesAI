"use client";

import { useState } from "react";

import { createClient } from "@/lib/supabase/client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback`,
      });
      setState(error ? "failed" : "sent");
    } catch {
      setState("failed");
    }
  }

  if (state === "sent") {
    return (
      <p className="space-y-4 rounded-2xl border border-black/5 bg-surface p-6 shadow-card" role="status">
        If there is an account for {email.trim()}, a link is on its way. Open it in this same browser.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-black/5 bg-surface p-6 shadow-card">
      <div>
        <label htmlFor="reset-email" className="block text-sm font-medium text-ink mb-1.5">
          Email
        </label>
        <input
          id="reset-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-black/10 bg-background px-3 py-2.5 text-ink outline-none focus:ring-2 focus:ring-accent/30"
        />
      </div>
      {state === "failed" ? (
        <p className="text-sm text-red-700" role="alert">
          The link could not be sent. Wait a little and try again.
        </p>
      ) : null}
      <button type="submit" disabled={state === "sending"} className="w-full rounded-full bg-accent text-white font-semibold py-3 hover:bg-accent-hover disabled:opacity-60 transition-colors">
        {state === "sending" ? "Sending…" : "Email me a link"}
      </button>
    </form>
  );
}
