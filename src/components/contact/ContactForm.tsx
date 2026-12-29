"use client";

import { useState } from "react";

import { FormError, SubmitButton, TextAreaField, TextField } from "@/components/form-fields";

/**
 * Sends to Netlify Forms. The form is registered by public/__forms.html, and the
 * post must go to that file: Next answers every other path itself.
 */
export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    setState("sending");
    try {
      const response = await fetch("/__forms.html", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(fields as unknown as Record<string, string>).toString(),
      });
      setState(response.ok ? "sent" : "failed");
    } catch {
      setState("failed");
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="border-t border-line pt-6">
        <h2 className="font-display text-2xl text-ink">Your message is on its way</h2>
        <p className="mt-2 leading-relaxed text-ink">We’ll reply to {email.trim()}.</p>
      </div>
    );
  }

  return (
    <form name="contact" onSubmit={onSubmit} className="space-y-5">
      <input type="hidden" name="form-name" value="contact" />
      <input type="hidden" name="subject" value="DeenNotes message (%{submissionId})" />
      <p className="hidden" aria-hidden>
        <label>
          Leave this empty <input name="bot-field" tabIndex={-1} autoComplete="off" />
        </label>
      </p>
      <TextField
        label="Name (optional)"
        name="name"
        type="text"
        autoComplete="name"
        value={name}
        onChange={setName}
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={setEmail}
      />
      <TextAreaField
        label="Message"
        name="message"
        rows={6}
        required
        maxLength={5000}
        value={message}
        onChange={setMessage}
      />
      {state === "failed" ? (
        <FormError>Your message wasn’t sent. It’s still here, so please try again.</FormError>
      ) : null}
      <SubmitButton busy={state === "sending"}>
        {state === "sending" ? "Sending…" : "Send message"}
      </SubmitButton>
    </form>
  );
}
