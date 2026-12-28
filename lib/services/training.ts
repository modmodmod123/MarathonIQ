import "server-only";
import type { Runner } from "@/lib/auth";
import { admin } from "@/lib/supabase/admin";
import { track } from "@/lib/telemetry";
import { assess, checkChanges, type Change, type Proposal, type StoredResult, type StoredWorkout } from "@/lib/training/adapt";
import { addDays, ageOn, diffDays, mondayOf } from "@/lib/training/dates";
import { generatePlan } from "@/lib/training/generate";
import type { Checkin } from "@/lib/training/readiness";
import { mergeActivities, recentBase, type Activity } from "@/lib/training/stats";
import { PlanError, RUN_TYPES, type Assessment, type Phase, type RunnerInput, type WorkoutType } from "@/lib/training/types";
import type { Database, Json } from "@/types/database";
import { loadRunnerData, must, type RunnerData } from "./profile";
import { raceConditions } from "./race";

type Tables = Database["public"]["Tables"];
export type WorkoutRow = Tables["workouts"]["Row"];
export type AdjustmentRow = Tables["plan_adjustments"]["Row"];
export type PlanRow = Omit<Tables["training_plans"]["Row"], "assessment"> & { assessment: Assessment };
export type Ctx = Pick<Runner, "db" | "user" | "today" | "units" | "profile" | "limits">;

export const asWorkout = (w: WorkoutRow) => w as unknown as StoredWorkout;

export async function loadPlan({ db, user }: Pick<Ctx, "db" | "user">) {
  const plan = await must(db.from("training_plans").select("*").eq("user_id", user.id).in("status", ["active", "paused"]).maybeSingle());
  return plan as unknown as PlanRow | null;
}
/** Sessions the runner can see. Row Level Security removes weeks outside a Free plan's preview. */
export async function loadWorkouts({ db, user }: Pick<Ctx, "db" | "user">, from: string, to: string) {
  return (await must(db.from("workouts").select("*").eq("user_id", user.id).gte("scheduled_date", from).lte("scheduled_date", to).order("scheduled_date"))).map(asWorkout);
}
/** The complete schedule, for server-side checks only. Never send this to the browser. */
async function fullSchedule(userId: string, from: string) {
  return (await must(admin().from("workouts").select("*").eq("user_id", userId).gte("scheduled_date", from).order("scheduled_date"))).map(asWorkout);
}

/** Logged sessions and other recorded runs as one list, newest first. */
export async function loadActivities({ db, user }: Pick<Ctx, "db" | "user">, from = "2000-01-01"): Promise<Activity[]> {
  const [results, history] = await Promise.all([
    must(db.from("workout_results").select("*, workouts!inner(id, scheduled_date, workout_type, title)").eq("user_id", user.id).neq("completion_status", "skipped").gte("workouts.scheduled_date", from).limit(1000)),
    must(db.from("running_history").select("*").eq("user_id", user.id).gte("activity_date", from).order("activity_date", { ascending: false }).limit(1000)),
  ]);
  return mergeActivities([
    ...results.map((r): Activity => ({
      id: r.id, date: r.workouts.scheduled_date, km: r.actual_distance || null, seconds: r.actual_duration_seconds || null, hr: r.average_heart_rate, rpe: r.perceived_effort,
      type: r.workouts.workout_type as Activity["type"], title: r.workouts.title, source: "manual", workoutId: r.workout_id, notes: r.notes, pain: r.pain_reported as Activity["pain"],
    })),
    ...history.map((h): Activity => ({ id: h.id, date: h.activity_date, km: h.distance, seconds: h.duration_seconds, hr: h.average_heart_rate, rpe: null, type: h.activity_type === "cross_training" ? "cross_training" : "run", title: h.activity_type === "race" ? "Race" : h.activity_type === "cross_training" ? "Cross-training" : "Run", source: h.source, startedAt: h.started_at, device: h.device, notes: h.notes })),
  ]).sort((a, b) => b.date.localeCompare(a.date));
}
export async function loadCheckins({ db, user }: Pick<Ctx, "db" | "user">, from: string) {
  return (await must(db.from("daily_checkins").select("*").eq("user_id", user.id).gte("checkin_date", from).order("checkin_date", { ascending: false }))) as (Tables["daily_checkins"]["Row"] & Checkin)[];
}
export const loadPending = async ({ db, user, today }: Pick<Ctx, "db" | "user" | "today">) =>
  must(db.from("plan_adjustments").select("*").eq("user_id", user.id).eq("status", "pending").or(`expires_on.is.null,expires_on.gte.${today}`).order("level", { ascending: false }).order("created_at", { ascending: false }));

/** Everything the engine needs, built only from what the runner has told us or logged. */
export function toRunnerInput(d: RunnerData, activities: Activity[], today: string): RunnerInput {
  if (!d.goal) throw new PlanError("goal", "Set your marathon goal first.");
  if (!d.availability) throw new PlanError("availability", "Tell us which days you can train.");
  if (!d.background?.experience_level) throw new PlanError("background", "Tell us about your running experience.");
  if (!d.profile.date_of_birth) throw new PlanError("background", "Add your date of birth.");
  const n = (t: keyof RunnerData["latest"]) => d.latest[t]?.numeric_value ?? null;
  const hr = (t: "max_hr" | "lactate_threshold_hr") => (d.latest[t]?.numeric_value ? { value: d.latest[t]!.numeric_value!, type: d.latest[t]!.measurement_type } : null);
  const base = recentBase(activities, today);
  return {
    today, age: ageOn(d.profile.date_of_birth, today), experience: d.background.experience_level as RunnerInput["experience"], runsPerWeek: d.background.runs_per_week,
    weeklyKm: n("weekly_distance"), longestKm: n("longest_run"), typicalPace: n("typical_pace"),
    races: d.races.map((r) => ({ distance: r.distance_type as "5k", seconds: r.finish_seconds, date: r.race_date })), marathonsCompleted: d.background.marathons_completed ?? 0,
    availableDays: d.availability.available_days, longRunDay: d.availability.long_run_day, sessionMinutes: d.availability.session_minutes, longRunMinutes: d.availability.long_run_minutes,
    strengthAccess: d.availability.strength_access as "none", treadmillOnly: d.availability.environment === "treadmill",
    limitation: (d.background.current_limitation ?? "none") as "none", hasInjuryHistory: Boolean(d.background.has_injury_history), fatigue: n("training_fatigue"), sleepHours: n("sleep_duration"),
    restingHr: n("resting_hr"), maxHr: hr("max_hr"), thresholdHr: hr("lactate_threshold_hr"), recentLoggedWeeklyKm: base.weeklyKm, recentLoggedLongestKm: base.longestKm,
    goal: {
      type: d.goal.goal_type as "finish", raceName: d.goal.race_name, raceDate: d.goal.race_date, targetSeconds: d.goal.target_finish_seconds,
      programmeWeeks: d.goal.programme_duration, intensity: d.goal.intensity_preference as "balanced", race: raceConditions(d.goal, d.profile.timezone),
    },
  };
}

/** Rebuilding part-way through a programme keeps its week numbers. The database allows at most 60. */
async function planOptions(ctx: Ctx, goal: { id: string; race_date: string }) {
  const first = await must(ctx.db.from("training_plans").select("start_date").eq("user_id", ctx.user.id).eq("goal_id", goal.id).order("start_date").limit(1).maybeSingle());
  if (!first || first.start_date >= ctx.today) return { continuing: false, weekOffset: 0 };
  const elapsed = Math.floor(diffDays(mondayOf(first.start_date), mondayOf(ctx.today)) / 7);
  const remaining = Math.min(52, Math.floor(diffDays(mondayOf(ctx.today), mondayOf(goal.race_date)) / 7) + 1);
  return { continuing: true, weekOffset: Math.max(0, Math.min(elapsed, 60 - remaining)) };
}
/** Builds without saving, for the review screen. */
export async function previewPlan(ctx: Ctx) {
  const data = await loadRunnerData(ctx);
  const activities = await loadActivities(ctx, addDays(ctx.today, -35));
  const input = toRunnerInput(data, activities, ctx.today);
  const options = await planOptions(ctx, data.goal!);
  return { data, input, plan: generatePlan(input, options), ...options };
}
/** Generates, validates and saves. The database replaces future planned sessions only; logged training is never touched. */
export async function createPlan(ctx: Ctx) {
  const { data, plan, continuing } = await previewPlan(ctx);
  const id = await must(admin().rpc("save_training_plan", {
    p_user: ctx.user.id, p_goal: data.goal!.id, p_workouts: plan.workouts as unknown as Json,
    p_plan: { plan_name: plan.plan_name, start_date: plan.start_date, end_date: plan.end_date, replace_from: ctx.today, assessment: plan.assessment as unknown as Json },
  }));
  await track(ctx.user.id, "plan_generated", { weeks: plan.assessment.weeks, rebuilt: continuing });
  return id;
}

/** Runs the adaptation rules and stores a proposal if there is something worth saying. */
export async function reassess(ctx: Ctx) {
  const plan = await loadPlan(ctx);
  if (!plan || plan.status !== "active") return;
  const [workouts, results, checkins, availability, recent] = await Promise.all([
    fullSchedule(ctx.user.id, addDays(ctx.today, -35)),
    must(ctx.db.from("workout_results").select("workout_id, completion_status, perceived_effort, actual_distance, pain_reported").eq("user_id", ctx.user.id).gte("recorded_at", addDays(ctx.today, -45))),
    loadCheckins(ctx, addDays(ctx.today, -7)),
    must(ctx.db.from("training_availability").select("available_days").eq("user_id", ctx.user.id).single()),
    must(ctx.db.from("plan_adjustments").select("rule, status, created_at").eq("user_id", ctx.user.id).eq("source", "engine").gte("created_at", addDays(ctx.today, -5))),
  ]);
  const proposal = assess({ today: ctx.today, workouts, results: results as StoredResult[], checkins, availableDays: availability.available_days });
  const pending = recent.filter((r) => r.status === "pending");
  if (pending.some((p) => p.rule === proposal.rule)) return;
  // Older engine advice no longer describes the runner's situation.
  await must(admin().from("plan_adjustments").update({ status: "expired", resolved_at: new Date().toISOString() }).eq("user_id", ctx.user.id).eq("source", "engine").eq("status", "pending"));
  // Safety advice is never limited by plan. Everything else is part of adaptive training.
  if (proposal.level === 1 || (proposal.level < 5 && !ctx.limits.adaptive_training)) return;
  // Do not nag: once answered, the same advice stays quiet for five days, unless it is about safety.
  if (proposal.level < 5 && recent.some((r) => r.rule === proposal.rule)) return;
  if (proposal.level === 5 && recent.some((r) => r.rule === proposal.rule && r.created_at.slice(0, 10) === ctx.today)) return;
  await storeProposal(ctx, plan.id, "engine", proposal);
}

export async function storeProposal(ctx: Pick<Ctx, "user" | "today">, planId: string, source: "engine" | "coach" | "runner", p: Proposal) {
  // A new coach suggestion replaces older open ones for the same session, so the runner is never asked to choose between copies.
  if (source === "coach") {
    const ids = new Set(p.changes.map((c) => c.workoutId));
    const open = await must(admin().from("plan_adjustments").select("id, changes").eq("user_id", ctx.user.id).eq("source", "coach").eq("status", "pending"));
    const replaced = open.filter((o) => (o.changes as unknown as Proposal["changes"]).some((c) => ids.has(c.workoutId))).map((o) => o.id);
    if (replaced.length) await must(admin().from("plan_adjustments").update({ status: "expired", resolved_at: new Date().toISOString() }).in("id", replaced));
  }
  const row = await must(admin().from("plan_adjustments").insert({
    user_id: ctx.user.id, plan_id: planId, source, level: p.level, rule: p.rule, title: p.title, reason: p.reason, changes: p.changes as unknown as NonNullable<Json>, expires_on: addDays(ctx.today, p.level === 5 ? 7 : 4),
  }).select("id").single());
  return row.id;
}

/** Validates against the live schedule and applies in one transaction. Returns a message when it cannot be applied. */
export async function applyProposal(ctx: Ctx, adjustmentId: string): Promise<string | null> {
  const adj = await must(ctx.db.from("plan_adjustments").select("*").eq("id", adjustmentId).eq("user_id", ctx.user.id).maybeSingle());
  if (!adj || adj.status !== "pending") return "This suggestion has already been dealt with.";
  const { updated, issues } = await dryRun(ctx, adj.changes as unknown as Change[]);
  if (issues.length) return `This can't be applied: ${issues[0]}`;
  const { error } = await admin().rpc("apply_adjustment", { p_user: ctx.user.id, p_adjustment: adjustmentId, p_workouts: updated as unknown as Json });
  if (error) return "Your schedule changed in the meantime, so nothing was applied. Please review it again.";
  return null;
}
export async function dryRun(ctx: Pick<Ctx, "db" | "user" | "today">, changes: Change[]) {
  const [workouts, availability] = await Promise.all([
    fullSchedule(ctx.user.id, addDays(ctx.today, -10)),
    must(ctx.db.from("training_availability").select("available_days").eq("user_id", ctx.user.id).single()),
  ]);
  return checkChanges(workouts, changes, { today: ctx.today, availableDays: availability.available_days });
}
/** Days in the next two weeks this session could safely move to. */
export async function moveOptions(ctx: Ctx, workoutId: string) {
  const [workouts, availability] = await Promise.all([
    fullSchedule(ctx.user.id, addDays(ctx.today, -10)),
    must(ctx.db.from("training_availability").select("available_days").eq("user_id", ctx.user.id).single()),
  ]);
  const w = workouts.find((x) => x.id === workoutId);
  if (!w) return [];
  return workouts.filter((o) => o.id !== workoutId && o.scheduled_date >= ctx.today && Math.abs(diffDays(w.scheduled_date, o.scheduled_date)) <= 7)
    .filter((o) => !checkChanges(workouts, [{ type: "move", workoutId, toDate: o.scheduled_date }], { today: ctx.today, availableDays: availability.available_days }).issues.length)
    .map((o) => ({ date: o.scheduled_date, swapsWith: o.title }));
}
export async function flagPlanReview(userId: string, reason: string) {
  await must(admin().from("training_plans").update({ needs_review: true, review_reason: reason }).eq("user_id", userId).in("status", ["active", "paused"]));
}
/** One row per week of the programme. Free runners see the distance of locked weeks, never the sessions in them. */
export async function planShape(ctx: Ctx, plan: PlanRow) {
  const rows = await must(admin().from("workouts").select("scheduled_date, week_number, phase, workout_type, target_distance, training_plans!inner(goal_id)").eq("user_id", ctx.user.id).eq("training_plans.goal_id", plan.goal_id).order("scheduled_date").limit(1000));
  const weeks = new Map<number, { week: number; start: string; km: number; long: number; phase: Phase; state: "past" | "current" | "future"; locked: boolean }>(), monday = mondayOf(ctx.today);
  for (const r of rows) {
    const start = mondayOf(r.scheduled_date), w = weeks.get(r.week_number) ?? { week: r.week_number, start, km: 0, long: 0, phase: r.phase as Phase, state: start < monday ? "past" : start === monday ? "current" : "future", locked: ctx.limits.visible_plan_weeks != null && r.week_number > ctx.limits.visible_plan_weeks };
    if (RUN_TYPES.has(r.workout_type as WorkoutType)) { w.km += r.target_distance ?? 0; if (r.workout_type === "long" || r.workout_type === "race") w.long = Math.max(w.long, r.target_distance ?? 0); }
    weeks.set(r.week_number, w);
  }
  return [...weeks.values()].sort((a, b) => a.week - b.week);
}
