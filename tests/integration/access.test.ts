import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { must } from "@/lib/services/profile";
import { createPlan, loadWorkouts, planShape, loadPlan, type Ctx } from "@/lib/services/training";
import { admin } from "@/lib/supabase/admin";
import { addDays } from "@/lib/training/dates";
import type { Database } from "@/types/database";
import { anon, cleanUp, onboarded, TODAY } from "./helpers";

type Table = keyof Database["public"]["Tables"];
let a: Ctx, b: Ctx, elite: Ctx;
beforeAll(async () => { [a, b, elite] = await Promise.all([onboarded(), onboarded(), onboarded("premium")]); await Promise.all([createPlan(a), createPlan(b), createPlan(elite)]); });
afterAll(cleanUp);
const OWNED: Table[] = ["profiles", "user_consents", "runner_metrics", "runner_background", "training_availability", "race_performances", "running_history", "marathon_goals", "training_plans", "workouts", "workout_results", "daily_checkins", "plan_adjustments", "race_day_plans", "subscriptions", "integrations", "notifications", "notification_preferences", "coach_conversations", "coach_messages", "user_roles"];
const SERVER_ONLY: Table[] = ["integration_credentials", "stripe_events", "analytics_events", "ai_action_log", "app_errors", "support_requests", "rate_limits", "admin_audit_log", "consent_log", "contract_cancellations"] as Table[];

describe("data isolation", () => {
  it.each(OWNED)("%s never shows another runner's rows", async (t) => {
    const { data, error } = await a.db.from(t).select("user_id");
    expect(error).toBeNull();
    expect((data as unknown as { user_id: string }[]).filter((r) => r.user_id !== a.user.id)).toEqual([]);
  });
  it.each([...OWNED, ...SERVER_ONLY])("%s is closed to visitors", async (t) => { const { data, error } = await anon().from(t).select("*").limit(1); expect(error?.code ?? data).toBe("42501"); });
  it.each(SERVER_ONLY)("%s is closed to signed-in runners", async (t) => { const { error } = await a.db.from(t).select("*").limit(1); expect(error?.code).toBe("42501"); });
  it("has a policy decision for every table", async () => {
    // A new table that nobody has thought about should fail here.
    const { definitions } = await (await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/`, { headers: { apikey: process.env.SUPABASE_SECRET_KEY! } })).json();
    expect(Object.keys(definitions).sort()).toEqual([...OWNED, ...SERVER_ONLY, "plan_products", "feature_flags", "academy_articles"].sort());
  });
  it("blocks writes to another runner's records", async () => {
    expect((await a.db.from("daily_checkins").insert({ user_id: b.user.id, checkin_date: TODAY })).error?.code).toBe("42501");
    const w = (await loadWorkouts(b, TODAY, addDays(TODAY, 14)))[0];
    expect((await a.db.from("workout_results").insert({ user_id: a.user.id, workout_id: w.id, completion_status: "completed" })).error?.code).toBe("42501");
    await a.db.from("runner_background").update({ marathons_completed: 77 }).eq("user_id", b.user.id);
    expect((await must(b.db.from("runner_background").select("marathons_completed").single())).marathons_completed).toBe(1);
  });
});
describe("what runners cannot change themselves", () => {
  it.each(["workouts", "training_plans", "plan_adjustments", "subscriptions", "coach_messages", "integrations", "user_roles", "plan_products", "feature_flags"] as Table[])("%s is read-only", async (t) => {
    const column = t === "plan_products" ? "tier" : t === "feature_flags" ? "key" : "id";
    expect((await a.db.from(t).delete().not(column as never, "is", null)).error?.code).toBe("42501");
    expect((await a.db.from(t).insert({} as never)).error?.code).toBe("42501");
  });
  it("cannot upgrade, become admin or mark itself as a demo", async () => {
    expect((await a.db.from("subscriptions").update({ plan_type: "elite", status: "active" }).eq("user_id", a.user.id)).error?.code).toBe("42501");
    expect((await a.db.from("user_roles").insert({ user_id: a.user.id, role: "admin" })).error?.code).toBe("42501");
    expect((await a.db.from("profiles").update({ is_demo: true }).eq("user_id", a.user.id)).error?.code).toBe("42501");
  });
  it.each(["save_training_plan", "apply_adjustment", "admin_stats", "admin_funnel", "purge_expired_data", "check_rate_limit"])("cannot call %s", async (fn) => {
    const args = { save_training_plan: { p_user: a.user.id, p_goal: a.user.id, p_plan: {}, p_workouts: [] }, apply_adjustment: { p_user: a.user.id, p_adjustment: a.user.id, p_workouts: [] }, check_rate_limit: { p_key: "x", p_max: 1, p_window_seconds: 1 } }[fn] ?? {};
    expect((await a.db.rpc(fn as never, args as never)).error?.code).toBe("42501");
  });
});
describe("plan limits", () => {
  it("shows Free runners four weeks and Premium runners everything", async () => {
    const weeks = async (c: Ctx) => new Set((await loadWorkouts(c, TODAY, addDays(TODAY, 400))).map((w) => w.week_number));
    expect(Math.max(...(await weeks(a)))).toBe(4);
    expect((await weeks(elite)).size).toBeGreaterThanOrEqual(16);
  });
  it("gives Free runners the shape of locked weeks but no sessions", async () => {
    const shape = await planShape(a, (await loadPlan(a))!);
    expect(shape.filter((w) => w.locked).length).toBe(shape.length - 4);
    expect(Object.keys(shape[0])).not.toContain("title");
  });
  it("hides Premium article text, but lists every article", async () => {
    const read = async (c: Ctx) => (await must(c.db.from("academy_articles").select("slug, content, free_access")));
    const free = await read(a), all = await read(elite), index = await must(a.db.rpc("academy_index"));
    expect(free.length).toBeGreaterThan(0); expect(free.every((x) => x.free_access)).toBe(true);
    expect(all.length).toBeGreaterThan(free.length); expect(index.length).toBe(all.length);
  });
  it.each([["active", 0, "premium"], ["past_due", 2, "premium"], ["past_due", 8, "free"], ["unpaid", 0, "free"], ["canceled", 0, "free"], ["incomplete", 0, "free"]])("status %s for %i days means %s", async (status, days, tier) => {
    await must(admin().from("subscriptions").update({ plan_type: "premium", status, current_period_end: new Date(Date.now() + 25 * 864e5).toISOString(), past_due_since: status === "past_due" ? new Date(Date.now() - days * 864e5).toISOString() : null } as never).eq("user_id", b.user.id));
    expect(await must(b.db.rpc("current_tier", { p_user: b.user.id }))).toBe(tier);
  });
});
