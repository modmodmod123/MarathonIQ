import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { env } from "@/lib/env";
import { admin } from "@/lib/supabase/admin";

export type EventName =
  | "onboarding_started" | "onboarding_completed" | "plan_generated" | "workout_viewed" | "workout_completed" | "checkin_completed"
  | "coach_used" | "subscription_started" | "subscription_cancelled" | "contract_cancelled" | "integration_connected" | "returned_after_inactivity" | "app_opened";

/** First-party product analytics. Pass only non-personal properties: never health values, names or free text. */
export async function track(userId: string, event: EventName, properties: Record<string, string | number | boolean> = {}) {
  const { error } = await admin().from("analytics_events").insert({ user_id: userId, event, properties });
  if (error) console.error("analytics", error.code);
}
/** Records that something failed, without personal data. Database errors can quote row values, so only codes are kept. */
export async function logError(scope: string, error: unknown) {
  const e = error as { code?: string; name?: string; digest?: string } | null;
  const message = e?.code ?? e?.name ?? "unknown";
  console.error(scope, message);
  await admin().from("app_errors").insert({ scope, message: String(message).slice(0, 200), digest: e?.digest ?? null });
}
export const clientIp = async () => (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
/** Limits how often something can be done. Keys hold IP and email addresses, so only a keyed hash of them is stored. */
export async function allowed(key: string, max: number, windowSeconds: number) {
  const { data, error } = await admin().rpc("check_rate_limit", { p_key: createHmac("sha256", env.supabaseSecret).update(key).digest("base64url"), p_max: max, p_window_seconds: windowSeconds });
  if (error) { console.error("rate_limit", error.code); return false; }
  return data;
}
