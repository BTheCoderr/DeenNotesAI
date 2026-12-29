"use client";

import { useEffect, useState } from "react";

import { FormError } from "@/components/form-fields";
import { PENDING_COOKIE, type Provider, pendingValue, providersFrom } from "@/lib/provider-sign-in";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseBrowserConfig } from "@/lib/supabase/env";

const LABEL: Record<Provider, string> = {
  apple: "Continue with Apple",
  google: "Continue with Google",
};

// Colours follow Apple's and Google's own button rules, not the DeenNotes palette.
const STYLE: Record<Provider, string> = {
  apple: "border-black bg-black text-white",
  google: "border-[#747775] bg-white text-[#1F1F1F]",
};

type Props = { next: string; emailUpdates?: boolean };

/** Shows nothing until Supabase says a provider is switched on. */
export function ProviderButtons({ next, emailUpdates = false }: Props) {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { url, anonKey } = getSupabaseBrowserConfig();
    fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey }, signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((settings) => setProviders(providersFrom(settings)))
      .catch(() => {
        /* email sign-in still works */
      });
    // Coming back with the browser's Back button can restore the page mid-click.
    const reset = () => setBusy(false);
    window.addEventListener("pageshow", reset);
    return () => {
      controller.abort();
      window.removeEventListener("pageshow", reset);
    };
  }, []);

  async function start(provider: Provider) {
    setBusy(true);
    setFailed(false);
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${PENDING_COOKIE}=${pendingValue({ next, emailUpdates })}; Path=/auth/callback; Max-Age=900; SameSite=Lax${secure}`;
    try {
      const { error } = await createClient().auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (!error) return;
    } catch {
      /* shown below */
    }
    setBusy(false);
    setFailed(true);
  }

  if (providers.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-sm text-muted">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>
      {providers.map((provider) => (
        <button
          key={provider}
          type="button"
          disabled={busy}
          onClick={() => void start(provider)}
          className={`flex min-h-[54px] w-full items-center justify-center gap-3 rounded-full border font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60 ${STYLE[provider]}`}
        >
          {provider === "apple" ? <AppleMark /> : <GoogleMark />}
          {LABEL[provider]}
        </button>
      ))}
      {failed ? <FormError>We couldn’t connect. Please try again, or use your email.</FormError> : null}
    </div>
  );
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
