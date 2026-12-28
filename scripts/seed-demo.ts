/**
 * Creates one clearly marked demo account with six weeks of sample training.
 *   DEMO_EMAIL=demo@example.com DEMO_PASSWORD=... npm run seed:demo
 * The account shows a "Demo data" banner on every page and is left out of admin totals. Running it again replaces the account.
 */
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { addDays, weekday, mondayOf } from "../lib/training/dates";
import { generatePlan } from "../lib/training/generate";
import { RUN_TYPES, type RunnerInput } from "../lib/training/types";
import type { Database, Json } from "../types/database";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, DEMO_EMAIL: email, DEMO_PASSWORD: password } = process.env;
if (!url || !key || !email || !password || password.length < 10) { console.error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, DEMO_EMAIL and DEMO_PASSWORD (10 characters or more)."); process.exit(1); }
const db = createClient<Database>(url, key, { auth: { persistSession: false } });
async function must<T>(q: PromiseLike<{ data: T; error: { message: string } | null }>) { const { data, error } = await q; if (error) throw new Error(error.message); return data as NonNullable<T>; }

async function main() {
  const { data: users, error } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const old = users.users.find((u) => u.email === email);
  if (old) {
    const p = await must(db.from("profiles").select("is_demo").eq("user_id", old.id).single());
    if (!p.is_demo) throw new Error("That email address belongs to a real account. Choose another one.");
    await db.auth.admin.deleteUser(old.id);
  }
  const made = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { first_name: "Demo", country: "IE", timezone: "Europe/Dublin", terms: true, consent_version: "demo" } });
  if (made.error) throw made.error;
  const user_id = made.data.user.id, today = new Date().toISOString().slice(0, 10), start = addDays(mondayOf(today), -42), race = addDays(start, 18 * 7 - 1);
  await must(db.from("profiles").update({ date_of_birth: "1989-05-20", weight: 68, height: 174, is_demo: true, onboarding_completed: true, onboarding_step: 10 }).eq("user_id", user_id).select());
  await must(db.from("user_consents").upsert({ user_id, consent_type: "health_data", granted: true, consent_version: "demo" }, { onConflict: "user_id,consent_type" }).select());
  await must(db.from("subscriptions").update({ plan_type: "elite", status: "active" }).eq("user_id", user_id).select());
  await must(db.from("runner_background").insert({ user_id, experience_level: "intermediate", years_running: 4, marathons_completed: 1, runs_per_week: 4, current_limitation: "none" }).select());
  const days = [0, 1, 3, 5, 6];
  await must(db.from("training_availability").insert({ user_id, available_days: days, long_run_day: 6, session_minutes: 75, long_run_minutes: 200, strength_access: "home" }).select());
  await must(db.from("race_performances").insert([{ user_id, distance_type: "half", finish_seconds: 6480, race_date: addDays(start, -40), race_name: "Demo half marathon" }, { user_id, distance_type: "10k", finish_seconds: 2985, race_date: addDays(start, -150), race_name: "Demo 10K" }]).select());
  await must(db.from("runner_metrics").insert([["weekly_distance", 38, "km"], ["longest_run", 15, "km"], ["typical_pace", 350, "sec_per_km"], ["resting_hr", 52, "bpm"], ["sleep_duration", 7.3, "h"]].map(([metric_type, numeric_value, unit]) => ({ user_id, metric_type: metric_type as string, numeric_value: numeric_value as number, unit: unit as string, recorded_at: start }))).select());
  const goal = await must(db.from("marathon_goals").insert({ user_id, race_name: "Demo City Marathon", race_location: "Sample data", race_date: race, first_marathon: false, goal_type: "target_time", target_finish_seconds: 13_800, programme_duration: 20 }).select("id").single());
  const input: RunnerInput = {
    today: start, age: 37, experience: "intermediate", runsPerWeek: 4, weeklyKm: 38, longestKm: 15, typicalPace: 350, races: [{ distance: "half", seconds: 6480, date: addDays(start, -40) }], marathonsCompleted: 1,
    availableDays: days, longRunDay: 6, sessionMinutes: 75, longRunMinutes: 200, strengthAccess: "home", treadmillOnly: false, limitation: "none", hasInjuryHistory: false, fatigue: 2, sleepHours: 7.3, restingHr: 52, maxHr: null, thresholdHr: null,
    recentLoggedWeeklyKm: null, recentLoggedLongestKm: null, goal: { type: "target_time", raceName: "Demo City Marathon", raceDate: race, targetSeconds: 13_800, programmeWeeks: 20, intensity: "balanced" },
  };
  const plan = generatePlan(input);
  await must(db.rpc("save_training_plan", { p_user: user_id, p_goal: goal.id, p_workouts: plan.workouts as unknown as Json, p_plan: { plan_name: plan.plan_name, start_date: plan.start_date, end_date: plan.end_date, replace_from: start, assessment: plan.assessment as unknown as Json } }));
  const past = await must(db.from("workouts").select("*").eq("user_id", user_id).lt("scheduled_date", today).neq("workout_type", "rest").order("scheduled_date"));
  await must(db.from("workout_results").insert(past.map((w, n) => {
    const skipped = n % 13 === 9, run = RUN_TYPES.has(w.workout_type as "easy"), pace = ((w.target_pace_min ?? 360) + (w.target_pace_max ?? 390)) / 2 - n * 0.3, km = run && !skipped ? Math.round((w.target_distance ?? 5) * (0.97 + (n % 4) * 0.02) * 10) / 10 : null;
    return { user_id, workout_id: w.id, completion_status: skipped ? "skipped" as const : "completed" as const, actual_distance: km, actual_duration_seconds: skipped ? null : km ? Math.round(km * pace) : 1500, perceived_effort: skipped ? null : Math.min(9, (w.effort_min ?? 3) + (n % 2)), average_heart_rate: km ? 138 + (w.intensity === "hard" ? 18 : 0) + (n % 5) : null, recorded_at: `${w.scheduled_date}T18:00:00Z` };
  })).select());
  await must(db.from("daily_checkins").insert(Array.from({ length: 20 }, (_, n) => { const date = addDays(today, -n - 1), monday = weekday(date) === 0; return { user_id, checkin_date: date, sleep_duration: 6.8 + (n % 4) * 0.4, sleep_quality: 3 + (n % 3 ? 1 : 0), energy_level: monday ? 3 : 4, soreness_level: monday ? 3 : 2, stress_level: 2 + (n % 2), recovery_rating: monday ? 3 : 4 }; })).select());
  console.log(`Demo account ready: ${email}. ${past.length} sessions logged, race on ${race}.`);
}
main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
