import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { emailUpdatesData } from "@/lib/email-updates";
import { PENDING_COOKIE, readPending } from "@/lib/provider-sign-in";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import { safeAppPath } from "@/lib/safe-app-path";

/**
 * OAuth / PKCE / email-confirmation redirects land here with `?code=`.
 * Email+password sign-in does not use this route; it sets the session in the browser directly.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const cookieStore = await cookies();
  const pending = readPending(cookieStore.get(PENDING_COOKIE)?.value);
  if (pending) cookieStore.set(PENDING_COOKIE, "", { path: "/auth/callback", maxAge: 0 });
  const next = pending?.next ?? safeAppPath(searchParams.get("next"));

  if (code) {
    const supabase = await createRouteHandlerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // The client marks reset links when they are requested, so they need no extra redirect address.
      const { redirectType } = data as { redirectType?: string | null };
      if (redirectType === "recovery") return NextResponse.redirect(`${origin}/reset-password`);
      // Only a tick is saved. Leaving it empty must not undo a choice made earlier.
      if (pending?.emailUpdates) {
        await supabase.auth.updateUser({ data: emailUpdatesData(true) }).catch(() => undefined);
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
    // Supabase accepts the link before it sends a code here, so the email is confirmed. Only the
    // browser differs from the one that asked, which is common when a mail app opens the link.
    if (error.code === "pkce_code_verifier_not_found") {
      return NextResponse.redirect(`${origin}/login?notice=opened-elsewhere`);
    }
  }

  if (pending) {
    return NextResponse.redirect(`${origin}/login?error=provider&next=${encodeURIComponent(next)}`);
  }
  return NextResponse.redirect(`${origin}/login?error=auth`);
}
