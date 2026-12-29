import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { accountGateUrl, needsAccount } from "@/lib/account-gate";
import { safeAppPath } from "@/lib/safe-app-path";

import { getSupabaseBrowserConfig } from "./env";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const { url: supabaseUrl, anonKey } = getSupabaseBrowserConfig();
  const supabase = createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search, searchParams } = request.nextUrl;

  /** Redirects must carry any refreshed session cookies, or the browser keeps the old ones. */
  function redirectTo(path: string) {
    const response = NextResponse.redirect(new URL(path, request.url));
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    return response;
  }

  if (!user && needsAccount(pathname)) {
    const returning = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
    return redirectTo(accountGateUrl(pathname, search, returning));
  }

  if (user && (pathname === "/login" || pathname === "/signup")) {
    return redirectTo(safeAppPath(searchParams.get("next")));
  }

  return supabaseResponse;
}
