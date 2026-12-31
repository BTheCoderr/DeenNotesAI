import { type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/middleware";

/** Next only runs this file from `src/`, beside `src/app`. */
export async function middleware(request: NextRequest) {
  return updateSession(request);
}

/** Pages only. The API routes check their own session, and the iPhone app calls them with a token. */
export const config = {
  matcher: ["/app/:path*", "/developer/:path*", "/login", "/signup"],
};
