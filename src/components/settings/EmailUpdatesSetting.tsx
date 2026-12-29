"use client";

import { useState } from "react";

import { CheckboxField, FormError } from "@/components/form-fields";
import { EMAIL_UPDATES_LABEL, emailUpdatesData } from "@/lib/email-updates";
import { createClient } from "@/lib/supabase/client";

export function EmailUpdatesSetting({ initial }: { initial: boolean }) {
  const [wanted, setWanted] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");

  async function change(next: boolean) {
    setWanted(next);
    setState("saving");
    let failed = true;
    try {
      const { error } = await createClient().auth.updateUser({ data: emailUpdatesData(next) });
      failed = Boolean(error);
    } catch {
      /* shown below */
    }
    if (failed) setWanted(!next);
    setState(failed ? "failed" : "saved");
  }

  return (
    <section className="space-y-3 border-t border-line pt-6">
      <h2 className="font-display text-xl text-ink">Email</h2>
      <CheckboxField
        label={EMAIL_UPDATES_LABEL}
        checked={wanted}
        disabled={state === "saving"}
        onChange={(next) => void change(next)}
      />
      <p role="status" className="text-sm text-muted">
        {state === "saved" ? (wanted ? "Saved. We’ll email you news." : "Saved. No news emails.") : null}
      </p>
      {state === "failed" ? (
        <FormError>Your choice could not be saved. Please try again.</FormError>
      ) : null}
    </section>
  );
}
