import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { admin } from "@/lib/supabase/admin";
import { allowed, logError } from "@/lib/telemetry";

const TABLES = ["profiles", "user_consents", "runner_metrics", "runner_background", "training_availability", "race_performances", "running_history", "marathon_goals", "training_plans", "workout_results", "daily_checkins", "plan_adjustments", "race_day_plans", "subscriptions", "integrations", "notifications", "notification_preferences", "coach_conversations", "coach_messages"] as const;
/** Everything we hold about the signed-in runner, as JSON. Access tokens are left out because they are credentials, not personal data. */
export async function GET() {
  const user = await getUserId();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  if (!(await allowed(`export:${user.id}`, 10, 3600))) return NextResponse.json({ error: "Too many exports. Please try again in an hour." }, { status: 429 });
  const db = await createClient(), out: Record<string, unknown> = { exported_at: new Date().toISOString(), account_email: user.email || null };
  const read = async (name: string, page: (from: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>) => {
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) { const { data, error } = await page(from); if (error) throw error; rows.push(...data!); if (data!.length < 1000) break; }
    out[name] = rows;
  };
  try {
    await Promise.all([
      ...TABLES.map((t) => read(t, (from) => db.from(t).select("*").eq("user_id", user.id).order(t === "profiles" || t === "runner_background" || t === "training_availability" || t === "notification_preferences" ? "user_id" : "id").range(from, from + 999))),
      // Locked weeks are still the runner's own data, so an export includes the whole plan.
      read("workouts", (from) => admin().from("workouts").select("*").eq("user_id", user.id).order("scheduled_date").order("id").range(from, from + 999)),
      read("analytics_events", (from) => admin().from("analytics_events").select("event, properties, created_at").eq("user_id", user.id).order("id").range(from, from + 999)),
      read("coach_usage_log", (from) => admin().from("ai_action_log").select("*").eq("user_id", user.id).order("id").range(from, from + 999)),
      read("consent_log", (from) => admin().from("consent_log").select("consent_type, granted, consent_version, created_at").eq("user_id", user.id).order("id").range(from, from + 999)),
      read("contract_cancellations", (from) => admin().from("contract_cancellations").select("*").eq("user_id", user.id).order("id").range(from, from + 999)),
      read("support_requests", (from) => admin().from("support_requests").select("*").eq("user_id", user.id).order("id").range(from, from + 999)),
    ]);
  } catch (e) { await logError("export", e); return NextResponse.json({ error: "We could not prepare your export. Please try again." }, { status: 500 }); }
  return new NextResponse(JSON.stringify(out, null, 2), { headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="marathon-iq-data-${new Date().toISOString().slice(0, 10)}.json"`, "cache-control": "no-store" } });
}
