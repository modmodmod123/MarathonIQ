"use server";
import { headers } from "next/headers";
import { getUserId } from "@/lib/auth";
import { admin } from "@/lib/supabase/admin";
import { allowed, logError } from "@/lib/telemetry";
export async function reportError(digest?: string) {
  const user = await getUserId();
  if (user && (await allowed(`report:${user.id}`, 20, 3600))) await logError("page", { code: "render_error", digest: String(digest ?? "").slice(0, 40) });
}
/** Counts a visit to the sign-up page, so conversion can be measured. Stores the event and the time, and nothing about the visitor. */
export async function countSignupVisit() {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (await allowed(`signup_view:${ip}`, 5, 3600)) await admin().from("analytics_events").insert({ user_id: null, event: "signup_viewed" });
}
