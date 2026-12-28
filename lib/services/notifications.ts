import "server-only";
import { admin } from "@/lib/supabase/admin";
import { track } from "@/lib/telemetry";
import { formatDate, plural } from "@/lib/format";
import { addDays, diffDays, mondayOf } from "@/lib/training/dates";
import { RUN_TYPES } from "@/lib/training/types";
import { formatDistance } from "@/lib/units";
import { weekSummary } from "@/lib/training/stats";
import { must } from "./profile";
import { loadActivities, loadPlan, loadWorkouts, reassess, type Ctx } from "./training";
import type { Database } from "@/types/database";

type Type = "upcoming_workout" | "missed_workout" | "weekly_summary" | "checkin_reminder" | "recommendation" | "race_countdown" | "billing";
interface Note { type: Type; key: string; title: string; message: string; href?: string }
const MILESTONES = [100, 50, 30, 14, 7, 3, 1];

/** Idempotent: each notification has a key, so running this twice a day never repeats one. */
export async function notify(userId: string, notes: Note[]) {
  if (!notes.length) return;
  await must(admin().from("notifications").upsert(notes.map((n) => ({ user_id: userId, notification_type: n.type, dedupe_key: n.key, title: n.title, message: n.message, href: n.href ?? null })), { onConflict: "user_id,dedupe_key", ignoreDuplicates: true }));
}
/** Works out what is worth telling this runner today, respecting their preferences. Tone rule: never guilt, never urgency. */
export async function dailyRefresh(ctx: Ctx) {
  const { db, user, today, units } = ctx, plan = await loadPlan(ctx);
  if (!plan) return;
  await reassess(ctx);
  const monday = mondayOf(today);
  const [prefs, workouts, activities, checkin, goal, pending, consent] = await Promise.all([
    must(db.from("notification_preferences").select("*").eq("user_id", user.id).maybeSingle()), loadWorkouts(ctx, addDays(monday, -7), addDays(today, 1)), loadActivities(ctx, addDays(monday, -7)),
    must(db.from("daily_checkins").select("id").eq("user_id", user.id).eq("checkin_date", today).maybeSingle()), must(db.from("marathon_goals").select("race_name, race_date").eq("id", plan.goal_id).maybeSingle()),
    must(db.from("plan_adjustments").select("id, title, level").eq("user_id", user.id).eq("status", "pending").eq("source", "engine").limit(1).maybeSingle()),
    must(db.from("user_consents").select("granted").eq("user_id", user.id).eq("consent_type", "health_data").maybeSingle()),
  ]);
  const on = (t: Exclude<Type, "billing">) => prefs?.[t] ?? true, notes: Note[] = [], active = plan.status === "active";
  const next = workouts.find((w) => w.scheduled_date === today && w.workout_type !== "rest" && w.completion_status === "planned");
  if (active && next && on("upcoming_workout")) notes.push({ type: "upcoming_workout", key: `today:${today}`, title: `Today: ${next.title}`, message: next.target_distance ? `${formatDistance(next.target_distance, units)}. ${next.description}` : next.description, href: `/app/workout/${next.id}` });
  const yesterday = workouts.find((w) => w.scheduled_date === addDays(today, -1) && RUN_TYPES.has(w.workout_type) && w.completion_status === "planned");
  if (active && yesterday && on("missed_workout")) notes.push({ type: "missed_workout", key: `missed:${yesterday.scheduled_date}`, title: "Yesterday's session is not logged", message: "If you ran it, add the result. If not, no problem: carry on with the plan and leave it out.", href: `/app/workout/${yesterday.id}` });
  if (active && !checkin && consent?.granted && ctx.limits.adaptive_training && on("checkin_reminder")) notes.push({ type: "checkin_reminder", key: `checkin:${today}`, title: "How are you feeling today?", message: "A 30-second check-in helps us pitch your training correctly.", href: "/app/recovery" });
  if (on("weekly_summary") && plan.start_date < monday) {
    const s = weekSummary(workouts, activities, addDays(monday, -1));
    if (s.sessions) notes.push({ type: "weekly_summary", key: `week:${monday}`, title: "Your week in review", message: `${s.completed} of ${plural(s.sessions, "session")} done and ${formatDistance(s.done, units)} run in the week of ${formatDate(s.start, "day")}.`, href: "/app/progress" });
  }
  const days = goal ? diffDays(today, goal.race_date) : -1, hit = MILESTONES.find((m) => days <= m && days > (MILESTONES[MILESTONES.indexOf(m) + 1] ?? 0));
  if (goal && hit && days > 0 && on("race_countdown") && diffDays(plan.generated_at.slice(0, 10), today) > 0) notes.push({ type: "race_countdown", key: `race:${goal.race_date}:${hit}`, title: `${plural(days, "day")} to ${goal.race_name}`, message: days <= 14 ? "Time to finalise your pacing, fuelling and kit." : "A good moment to look at how your training is going.", href: days <= 30 ? "/app/race-day" : "/app/progress" });
  if (pending && (on("recommendation") || pending.level === 5)) notes.push({ type: "recommendation", key: `adjust:${pending.id}`, title: pending.title, message: "There is a suggestion for your plan waiting on your dashboard.", href: "/app/dashboard" });
  await notify(user.id, notes);
  if (active && plan.end_date < today) await must(admin().from("training_plans").update({ status: "completed" }).eq("id", plan.id));
}
/** Runs the daily work on the first visit of the day, so the product is fully functional even without a scheduler. */
export async function refreshOncePerDay(ctx: Ctx) {
  const last = await must(admin().from("analytics_events").select("created_at").eq("user_id", ctx.user.id).eq("event", "app_opened").order("created_at", { ascending: false }).limit(1).maybeSingle());
  const lastDay = last?.created_at.slice(0, 10);
  if (last && Date.now() - Date.parse(last.created_at) < 4 * 3600_000) return;
  if (lastDay && diffDays(lastDay, ctx.today) >= 14) await track(ctx.user.id, "returned_after_inactivity");
  await track(ctx.user.id, "app_opened");
  await dailyRefresh(ctx);
}
export type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];
