import { appleAppSite } from "@/lib/apple-app-site";

export const dynamic = "force-dynamic";

/** Not found until APPLE_TEAM_ID is set, so nothing is promised to an iPhone before the app is built for it. */
export function GET() {
  const body = appleAppSite(process.env.APPLE_TEAM_ID);
  return body ? Response.json(body, { headers: { "Cache-Control": "public, max-age=3600" } }) : new Response("Not found", { status: 404 });
}
