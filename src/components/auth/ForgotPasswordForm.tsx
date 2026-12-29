"use client";

import { useState } from "react";
import Link from "next/link";

import { authLink, FormError, SubmitButton, TextField } from "@/components/form-fields";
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
      <p className="border-t border-line pt-6 leading-relaxed text-ink" role="status">
        If there is an account for {email.trim()}, a link is on its way. Open it in this same browser.
      </p>
    );
  }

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
      {state === "failed" ? (
        <FormError>The link could not be sent. Wait a little and try again.</FormError>
      ) : null}
      <SubmitButton busy={state === "sending"}>
        {state === "sending" ? "Sending…" : "Email me a link"}
      </SubmitButton>
      <p className="text-center">
        <Link href="/login" className={authLink}>
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
