import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { env } from "@/lib/env";
import { formatDate } from "@/lib/format";
import { loadRunnerData, must } from "@/lib/services/profile";
import { dryRun, loadActivities, loadCheckins, loadPlan, loadWorkouts, storeProposal, type Ctx } from "@/lib/services/training";
import { raceConditions } from "@/lib/services/race";
import { admin } from "@/lib/supabase/admin";
import type { Change, StoredWorkout } from "@/lib/training/adapt";
import { addDays, DAY_NAMES, diffDays, isDate } from "@/lib/training/dates";
import { RACE_LABEL } from "@/lib/training/paces";
import { raceFacts } from "@/lib/training/race";
import { readiness } from "@/lib/training/readiness";
import { formatClock, formatDistance, formatPace, formatPaceRange, localiseText } from "@/lib/units";
import { SYSTEM } from "./prompt";
import { coachReply, type CoachReply } from "./schema";

export class CoachError extends Error { constructor(public code: "unavailable" | "busy" | "refused" | "invalid") { super(code); this.name = `Coach_${code}`; } }

/** Messages used this calendar month, from the audit log. */
export async function coachUsage(userId: string, today: string) {
  const { count, error } = await admin().from("ai_action_log").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("outcome", "answered").gte("created_at", `${today.slice(0, 7)}-01`);
  if (error) throw new Error("coach_usage");
  return count ?? 0;
}
export const logCoach = async (userId: string, row: { outcome: string; model?: string; proposed_action?: string; input_tokens?: number; output_tokens?: number; latency_ms?: number }) => must(admin().from("ai_action_log").insert({ user_id: userId, ...row }));

/** The smallest useful picture of the runner. No name, email, date of birth or free-text medical notes, and never data from Strava, whose terms forbid it. */
export async function buildContext(ctx: Ctx) {
  const { today, units } = ctx;
  const [d, plan, workouts, all, checkins] = await Promise.all([loadRunnerData(ctx), loadPlan(ctx), loadWorkouts(ctx, addDays(today, -14), addDays(today, 21)), loadActivities(ctx, addDays(today, -28)), loadCheckins(ctx, addDays(today, -7))]);
  const activities = all.filter((a) => a.source !== "strava"), codes = new Map<string, StoredWorkout>(), km = (n: number | null) => formatDistance(n, units), lines: string[] = [];
  lines.push(`Today: ${formatDate(today, "weekday")} ${today.slice(0, 4)} (${today}). Units: ${units}.`);
  if (d.goal) lines.push(`Goal: ${d.goal.race_name} on ${d.goal.race_date}, ${diffDays(today, d.goal.race_date)} days away. Objective: ${d.goal.goal_type.replace("_", " ")}${d.goal.target_finish_seconds ? `, target ${formatClock(d.goal.target_finish_seconds)}` : ""}.`);
  const race = d.goal && raceConditions(d.goal, d.profile.timezone);
  if (race) lines.push(`About the race (averages and estimates, not a forecast): ${raceFacts(race, units, formatDate(d.goal!.race_date, "month").split(" ")[0]).filter((f) => !/^Not /.test(f.value)).map((f) => `${f.label}: ${f.value}. ${f.detail}`).join(" ")}`);
  if (d.background) lines.push(`Experience: ${d.background.experience_level}. Marathons finished: ${d.background.marathons_completed ?? "unknown"}.`);
  if (d.availability) lines.push(`Available days: ${d.availability.available_days.map((x) => DAY_NAMES[x]).join(", ")}. Long run: ${DAY_NAMES[d.availability.long_run_day]}. Normal sessions up to ${d.availability.session_minutes} min.${d.availability.schedule_constraints ? ` Runner's note on schedule: "${d.availability.schedule_constraints}"` : ""}`);
  if (d.races.length) lines.push(`Race results: ${d.races.slice(0, 4).map((r) => `${RACE_LABEL[r.distance_type as "5k"]} ${formatClock(r.finish_seconds)} on ${r.race_date}`).join("; ")}.`);
  if (d.healthConsent && d.background?.current_limitation && d.background.current_limitation !== "none") lines.push(`Physical limitation reported: ${d.background.current_limitation === "limiting" ? "yes, it affects running" : "yes, being managed"}.`);
  if (plan) {
    lines.push(`Plan: ${localiseText(plan.assessment.summary, units)} Status: ${plan.status}. ${localiseText(plan.assessment.paces.evidence, units)}.`);
    lines.push("Schedule (code, date, session, status):");
    workouts.filter((w) => w.workout_type !== "rest").forEach((w, n) => {
      const code = `S${n + 1}`; codes.set(code, w);
      lines.push(`${code} | ${w.scheduled_date} ${formatDate(w.scheduled_date, "short")} | ${w.title}${w.target_distance ? `, ${km(w.target_distance)}` : ""}, ${w.intensity}${w.target_pace_min ? `, ${formatPaceRange(w.target_pace_min, w.target_pace_max, units)} estimated` : ""} | ${w.completion_status === "planned" && w.scheduled_date < today ? "not logged" : w.completion_status}`);
    });
  } else lines.push("Plan: none active.");
  lines.push(activities.length ? "Logged in the last 28 days:" : "Nothing logged in the last 28 days.");
  activities.slice(0, 25).forEach((a) => lines.push(`${a.date} | ${a.title}${a.km ? ` ${km(a.km)}` : ""}${a.seconds ? ` in ${formatClock(a.seconds)}` : ""}${a.km && a.seconds ? ` (${formatPace(a.seconds / a.km, units)})` : ""}${a.rpe ? `, effort ${a.rpe}/10` : ""}${d.healthConsent && a.pain && a.pain !== "none" ? `, pain reported: ${a.pain.replace("_", " ")}` : ""}`));
  if (d.healthConsent && checkins.length) { lines.push("Check-ins, last 7 days:"); checkins.forEach((c) => { const r = readiness(c); lines.push(`${c.checkin_date} | ${r ? `readiness estimate ${r.score}/100` : "partial"}${c.sleep_duration != null ? `, sleep ${c.sleep_duration} h` : ""}${c.soreness_level ? `, soreness ${c.soreness_level}/5` : ""}${c.energy_level ? `, energy ${c.energy_level}/5` : ""}${c.pain_reported !== "none" ? `, pain: ${c.pain_reported.replace("_", " ")}` : ""}`); }); }
  return { text: lines.join("\n"), codes, plan };
}

let client: Anthropic | null = null;
export async function ask(context: string, history: { role: "user" | "assistant"; content: string }[], question: string) {
  client ??= new Anthropic({ timeout: 90_000, maxRetries: 2 });
  const started = Date.now();
  // The API needs the first turn to come from the user.
  const past = history.slice(history.findIndex((m) => m.role === "user"));
  try {
    const res = await client.beta.messages.create({
      model: env.coachModel, max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [...past, { role: "user", content: `<runner_data>\n${context.replaceAll("</runner_data>", "")}\n</runner_data>\n\n${question}` }],
      output_config: { effort: "medium", format: zodOutputFormat(coachReply) },
    });
    if (res.stop_reason === "refusal") throw new CoachError("refused");
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const data = parseReply(res.stop_reason === "end_turn" ? text : "");
    return { data, usage: { model: res.model, input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens, latency_ms: Date.now() - started } };
  } catch (e) {
    if (e instanceof CoachError) throw e;
    if (e instanceof Anthropic.RateLimitError || (e instanceof Anthropic.APIError && e.status === 529)) throw new CoachError("busy");
    if (e instanceof Anthropic.APIError) throw new CoachError("unavailable");
    throw e;
  }
}
/** Never trusts the model's output: anything that does not match the schema is discarded. */
export function parseReply(text: string): CoachReply {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new CoachError("invalid"); }
  const p = coachReply.safeParse(raw);
  if (!p.success || !p.data.reply.trim()) throw new CoachError("invalid");
  return p.data;
}
export function toChange(a: NonNullable<CoachReply["action"]>, codes: Map<string, { id: string }>): Change | null {
  const w = codes.get(a.workout);
  if (!w) return null;
  if (a.type === "move") return a.to_date && isDate(a.to_date) ? { type: "move", workoutId: w.id, toDate: a.to_date } : null;
  if (a.type === "scale") return a.factor != null && a.factor >= 0.4 && a.factor < 1 ? { type: "scale", workoutId: w.id, factor: a.factor } : null;
  return { type: a.type, workoutId: w.id };
}
/** Turns a requested change into a proposal the runner can accept, if the training rules allow it. */
export async function propose(ctx: Ctx, planId: string, action: NonNullable<CoachReply["action"]>, codes: Map<string, { id: string }>): Promise<{ id: string | null; note: string | null }> {
  const change = toChange(action, codes);
  if (!change) return { id: null, note: "I could not match that change to a session in your plan, so nothing was suggested." };
  const { issues } = await dryRun(ctx, [change]);
  if (issues.length) return { id: null, note: `I looked at changing your plan, but the training checks ruled it out: ${issues[0]}${/[.!?]$/.test(issues[0]) ? "" : "."}` };
  return { id: await storeProposal(ctx, planId, "coach", { level: 2, rule: `coach_${action.type}`, title: action.title.slice(0, 120), reason: action.reason.slice(0, 500), changes: [change] }), note: null };
}
