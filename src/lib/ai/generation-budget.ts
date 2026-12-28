import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseBrowserConfig, getSupabaseServiceRoleKey } from "@/lib/supabase/env";
import { dailyCap, subscriptionAccessDetail } from "./usage-policy";

export async function reserveGeneration(userId: string) {
  const cap = dailyCap(process.env.AI_DAILY_REQUEST_CAP);
  const key = process.env.REVENUECAT_V1_SECRET_KEY?.trim();
  const role = getSupabaseServiceRoleKey();
  if (!cap || !key || !role) throw new Error("AI unavailable");
  const response = await fetch("https://api.revenuecat.com/v1/subscribers/" + encodeURIComponent(userId), {
    headers: { Authorization: "Bearer " + key, Accept: "application/json" },
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("Subscription unavailable");
  const detail = subscriptionAccessDetail(
    await response.json(),
    process.env.REVENUECAT_PREMIUM_ENTITLEMENT?.trim() || "DeenNotes AI Pro",
    Date.now(),
    process.env.REVENUECAT_ALLOW_SANDBOX === "true" &&
      ["deploy-preview", "branch-deploy", "dev"].includes(process.env.CONTEXT ?? ""),
  );
  if (detail.access === "unknown") {
    if (detail.reason === "sandbox") throw new Error("Subscription sandbox");
    throw new Error("Subscription unavailable");
  }
  const access = detail.access;
  const admin = createClient(getSupabaseBrowserConfig().url, role, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.rpc("reserve_ai_generation", {
    p_user: userId, p_paid: access === "plus", p_cap: cap,
  });
  if (error || !data) throw new Error("Reservation unavailable");
  if (data.status === "quota" || data.status === "budget" || data.status === "busy")
    return { denied: String(data.status) };
  const ticket: unknown = data.ticket;
  if (data.status !== "reserved" || typeof ticket !== "string" || !ticket) throw new Error("Invalid reservation");
  return {
    ticket,
    async finish(result: Record<string, unknown> | null) {
      const saved = await admin.rpc("finish_ai_generation", {p_user:userId, p_ticket:ticket, p_result:result});
      if (saved.error || !Number.isInteger(saved.data?.freeUsed)) throw new Error("Save unavailable");
      return saved.data.freeUsed as number;
    },
  };
}
