"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, GENERIC, invalid, ok, type ActionResult } from "@/lib/action";
import { requireOnboarded } from "@/lib/auth";
import { loadRunnerData, must } from "@/lib/services/profile";
import { applyProposal, createPlan, dryRun, flagPlanReview, loadPlan, moveOptions, reassess, storeProposal } from "@/lib/services/training";
import { admin } from "@/lib/supabase/admin";
import { logError, track } from "@/lib/telemetry";
import type { Change } from "@/lib/training/adapt";
import { formatDate } from "@/lib/format";
import { isPlausibleRace } from "@/lib/training/paces";
import { PlanError, RUN_TYPES, type WorkoutType } from "@/lib/training/types";
import { changeSchema, checkinSchema, raceDaySchema, raceResultSchema, resultSchema, runSchema } from "@/lib/validation/training";

const refresh = () => revalidatePath("/app", "layout");
const id = z.uuid();
async function guard<T>(scope: string, fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try { return await fn(); } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith("NEXT_")) throw e;
    if (e instanceof PlanError) return fail(e.message);
    await logError(scope, e);
    return fail(GENERIC);
  }
}

export async function logResult(input: unknown): Promise<ActionResult> {
  const runner = await requireOnboarded(), { db, user, today, units } = runner;
  const p = resultSchema(units).safeParse(input);
  if (!p.success) return invalid(p.error);
  return guard("log_result", async () => {
    const v = p.data, w = await must(db.from("workouts").select("id, scheduled_date, workout_type").eq("id", v.workoutId).eq("user_id", user.id).maybeSingle());
    if (!w) return fail("We could not find that session. It may have been replaced by a newer plan.");
    if (w.scheduled_date > today) return fail("You can log this session on the day, or move it earlier first.");
    if (w.workout_type === "rest") return fail("There is nothing to log on a rest day.");
    const skipped = v.completion_status === "skipped", run = RUN_TYPES.has(w.workout_type as WorkoutType);
    if (!skipped && run && !v.distance) return fail("Enter the distance you ran.", { distance: "Enter the distance you ran." });
    const consent = await must(db.from("user_consents").select("granted").eq("user_id", user.id).eq("consent_type", "health_data").maybeSingle());
    await must(db.from("workout_results").upsert({
      workout_id: w.id, user_id: user.id, completion_status: v.completion_status, actual_distance: skipped ? null : v.distance, actual_duration_seconds: skipped ? null : v.duration,
      average_heart_rate: skipped || !consent?.granted ? null : v.heart_rate, perceived_effort: skipped ? null : v.perceived_effort, pain_reported: v.pain_reported, notes: v.notes, updated_at: new Date().toISOString(),
    }, { onConflict: "workout_id" }));
    if (!skipped) await track(user.id, "workout_completed", { type: w.workout_type, partial: v.completion_status === "partial" });
    await reassess(runner);
    refresh();
    return ok(skipped ? "Marked as skipped. Nothing is added back to your plan." : "Session logged.");
  });
}
export async function clearResult(workoutId: string): Promise<ActionResult> {
  const { db, user } = await requireOnboarded();
  if (!id.safeParse(workoutId).success) return fail(GENERIC);
  return guard("clear_result", async () => { await must(db.from("workout_results").delete().eq("workout_id", workoutId).eq("user_id", user.id)); refresh(); return ok("Result removed."); });
}
export async function saveCheckin(input: unknown): Promise<ActionResult> {
  const runner = await requireOnboarded(), { db, user, today } = runner, p = checkinSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  return guard("checkin", async () => {
    const consent = await must(db.from("user_consents").select("granted").eq("user_id", user.id).eq("consent_type", "health_data").maybeSingle());
    if (!consent?.granted) return fail("Check-ins use health information. Switch this on under Settings, Privacy first.");
    await must(db.from("daily_checkins").upsert({ user_id: user.id, checkin_date: today, ...p.data }, { onConflict: "user_id,checkin_date" }));
    await track(user.id, "checkin_completed");
    await reassess(runner);
    refresh();
    return ok("Check-in saved.");
  });
}
export async function addRun(input: unknown): Promise<ActionResult> {
  const { db, user, today, units } = await requireOnboarded(), p = runSchema(units, today).safeParse(input);
  if (!p.success) return invalid(p.error);
  return guard("add_run", async () => {
    const { duration, heart_rate, ...v } = p.data;
    const consent = await must(db.from("user_consents").select("granted").eq("user_id", user.id).eq("consent_type", "health_data").maybeSingle());
    await must(db.from("running_history").insert({ user_id: user.id, ...v, distance: v.distance || null, duration_seconds: duration, average_heart_rate: consent?.granted ? heart_rate : null }));
    refresh();
    return ok("Added to your history.");
  });
}
export async function deleteRun(runId: string): Promise<ActionResult> {
  const { db, user } = await requireOnboarded();
  if (!id.safeParse(runId).success) return fail(GENERIC);
  return guard("delete_run", async () => { await must(db.from("running_history").delete().eq("id", runId).eq("user_id", user.id)); refresh(); return ok("Removed from your history."); });
}
export async function addRaceResult(input: unknown): Promise<ActionResult> {
  const { db, user, today } = await requireOnboarded(), p = raceResultSchema(today).safeParse(input);
  if (!p.success) return invalid(p.error);
  const { time, ...v } = p.data;
  if (!isPlausibleRace(v.distance_type, time)) return fail("Please check the highlighted fields.", { time: "That time does not look right for this distance." });
  return guard("race_result", async () => {
    await must(db.from("race_performances").upsert({ user_id: user.id, ...v, finish_seconds: time }, { onConflict: "user_id,distance_type,race_date" }));
    await flagPlanReview(user.id, "You added a race result, which may change your training paces.");
    refresh();
    return ok("Race result saved. Your marathon estimate has been updated.");
  });
}
export async function deleteRaceResult(raceId: string): Promise<ActionResult> {
  const { db, user } = await requireOnboarded();
  if (!id.safeParse(raceId).success) return fail(GENERIC);
  return guard("delete_race", async () => { await must(db.from("race_performances").delete().eq("id", raceId).eq("user_id", user.id)); refresh(); return ok("Race result removed."); });
}

/** A change the runner makes themselves. Same validation as any other change. */
export async function changeWorkout(input: unknown): Promise<ActionResult> {
  const runner = await requireOnboarded(), p = changeSchema.safeParse(input);
  if (!p.success) return fail(GENERIC);
  return guard("change_workout", async () => {
    const plan = await loadPlan(runner), change = p.data as Change;
    if (!plan) return fail("You have no active plan.");
    // Checks visibility as well as ownership: weeks hidden on the Free plan cannot be edited blind.
    if (!(await must(runner.db.from("workouts").select("id").eq("id", change.workoutId).maybeSingle()))) return fail("We could not find that session.");
    const { issues } = await dryRun(runner, [change]);
    if (issues.length) return fail(`This can't be changed: ${issues[0]}`);
    const what = { move: "Moved a session", make_easy: "Changed a session to an easy run", rest: "Changed a session to rest", scale: "Shortened a session", shift_pace: "Adjusted pace" }[change.type];
    const adj = await storeProposal(runner, plan.id, "runner", { level: 2, rule: `runner_${change.type}`, title: what, reason: "You asked for this change.", changes: [change] });
    const problem = await applyProposal(runner, adj);
    refresh();
    return problem ? fail(problem) : ok(change.type === "move" ? `Moved to ${formatDate(change.toDate, "short")}.` : "Session updated.");
  });
}
export async function respondToAdjustment(adjustmentId: string, accept: boolean): Promise<ActionResult> {
  const runner = await requireOnboarded();
  if (!id.safeParse(adjustmentId).success) return fail(GENERIC);
  return guard("adjustment", async () => {
    if (accept) {
      const problem = await applyProposal(runner, adjustmentId);
      refresh();
      return problem ? fail(problem) : ok("Your plan has been updated.");
    }
    await must(admin().from("plan_adjustments").update({ status: "dismissed", resolved_at: new Date().toISOString() }).eq("id", adjustmentId).eq("user_id", runner.user.id).eq("status", "pending"));
    refresh();
    return ok("Keeping your plan as it is.");
  });
}
export async function pausePlan(): Promise<ActionResult> {
  const { user } = await requireOnboarded();
  return guard("pause", async () => {
    await must(admin().from("training_plans").update({ status: "paused" }).eq("user_id", user.id).eq("status", "active"));
    await must(admin().from("plan_adjustments").update({ status: "applied", resolved_at: new Date().toISOString() }).eq("user_id", user.id).eq("status", "pending").eq("level", 5));
    refresh();
    return ok("Your plan is paused. Take the time you need.");
  });
}
/** Coming back after a pause always rebuilds from current training, never from where the old plan had got to. */
export async function resumePlan(): Promise<ActionResult> {
  const runner = await requireOnboarded();
  return guard("resume", async () => { await createPlan(runner); refresh(); return ok("Welcome back. Your plan has been rebuilt from today."); });
}
export async function saveRaceDay(input: unknown): Promise<ActionResult> {
  const runner = await requireOnboarded(), p = raceDaySchema.safeParse(input);
  if (!runner.limits.race_day_centre) return fail("The race-day centre is part of Premium.");
  if (!p.success) return invalid(p.error);
  return guard("race_day", async () => {
    const { goal } = await loadRunnerData(runner);
    if (!goal) redirect("/app/profile?tab=goal");
    const { planned_finish, ...v } = p.data;
    await must(runner.db.from("race_day_plans").upsert({ user_id: runner.user.id, goal_id: goal.id, planned_finish_seconds: planned_finish, ...v }, { onConflict: "goal_id" }));
    refresh();
    return ok("Race-day plan saved.");
  });
}
/** Days this session can safely move to, worked out when the runner asks. */
export async function getMoveOptions(workoutId: string): Promise<ActionResult<{ date: string; swapsWith: string }[]>> {
  const runner = await requireOnboarded();
  if (!id.safeParse(workoutId).success) return fail(GENERIC);
  return guard("move_options", async () => {
    if (!(await must(runner.db.from("workouts").select("id").eq("id", workoutId).maybeSingle()))) return fail("We could not find that session.");
    return ok(undefined, await moveOptions(runner, workoutId));
  });
}
