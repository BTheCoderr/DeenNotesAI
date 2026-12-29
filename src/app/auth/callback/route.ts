import { NextResponse } from "next/server";

import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import { safeAppPath } from "@/lib/safe-app-path";

/**
 * OAuth / PKCE / email-confirmation redirects land here with `?code=`.
 * Email+password sign-in does not use this route; it sets the session in the browser directly.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeAppPath(searchParams.get("next"));

  if (code) {
    const supabase = await createRouteHandlerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // The client marks reset links when they are requested, so they need no extra redirect address.
      const { redirectType } = data as { redirectType?: string | null };
      if (redirectType === "recovery") return NextResponse.redirect(`${origin}/reset-password`);
      return NextResponse.redirect(`${origin}${next}`);
    }
    // Supabase accepts the link before it sends a code here, so the email is confirmed. Only the
    // browser differs from the one that asked, which is common when a mail app opens the link.
    if (error.code === "pkce_code_verifier_not_found") {
      return NextResponse.redirect(`${origin}/login?notice=opened-elsewhere`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
