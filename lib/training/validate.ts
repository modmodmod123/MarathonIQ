import { ENGINE } from "./config";
import { addDays, diffDays, isDate, weekday } from "./dates";
import type { GeneratedPlan, PlannedWorkout, RunnerInput } from "./types";
import { QUALITY_TYPES, RUN_TYPES } from "./types";

type W = Pick<PlannedWorkout, "scheduled_date" | "workout_type" | "target_distance" | "title" | "week_number" | "main_set" | "description" | "intensity" | "target_pace_min" | "target_pace_max">;
const isRun = (w: W) => RUN_TYPES.has(w.workout_type);
const isHard = (w: W) => w.workout_type === "long" || QUALITY_TYPES.has(w.workout_type);

/** Rules every schedule must satisfy, whether it was generated, adjusted, or suggested by the AI coach. */
export function validateSchedule(workouts: W[], opts: { availableDays: number[]; raceDate: string }): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  const byDate = [...workouts].sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  for (const w of byDate) {
    if (!isDate(w.scheduled_date)) issues.push(`"${w.title}" has an invalid date`);
    if (seen.has(w.scheduled_date)) issues.push(`two sessions fall on ${w.scheduled_date}`);
    seen.add(w.scheduled_date);
    if (w.scheduled_date > opts.raceDate) issues.push(`"${w.title}" is scheduled after race day`);
    if (w.workout_type !== "rest" && w.workout_type !== "race" && !opts.availableDays.includes(weekday(w.scheduled_date))) {
      issues.push(`"${w.title}" is on ${w.scheduled_date}, a day you marked as unavailable`);
    }
    if (!w.title || !w.description || !w.main_set) issues.push(`the session on ${w.scheduled_date} has no instructions`);
    if (isRun(w) && !(w.target_distance! > 0)) issues.push(`"${w.title}" on ${w.scheduled_date} has no distance`);
    if (w.target_pace_min != null && (w.target_pace_max == null || w.target_pace_min > w.target_pace_max || w.target_pace_min < 150 || w.target_pace_max > 900)) {
      issues.push(`"${w.title}" on ${w.scheduled_date} has an implausible pace range`);
    }
  }
  for (let n = 1; n < byDate.length; n++) {
    const a = byDate[n - 1], b = byDate[n];
    if (isHard(a) && isHard(b) && diffDays(a.scheduled_date, b.scheduled_date) === 1) issues.push(`two demanding sessions fall on consecutive days (${a.scheduled_date} and ${b.scheduled_date})`);
  }
  return issues;
}

export function weeklyVolumes(workouts: W[]) {
  const map = new Map<number, number>();
  for (const w of workouts) if (isRun(w) && w.workout_type !== "race") map.set(w.week_number, (map.get(w.week_number) ?? 0) + (w.target_distance ?? 0));
  return map;
}

export function validatePlan(plan: GeneratedPlan, input: RunnerInput, opts: { continuing?: boolean } = {}): string[] {
  const { workouts } = plan;
  const issues = validateSchedule(workouts, { availableDays: input.availableDays, raceDate: input.goal.raceDate });

  const races = workouts.filter((w) => w.workout_type === "race");
  if (races.length !== 1 || races[0].scheduled_date !== input.goal.raceDate || plan.end_date !== input.goal.raceDate) issues.push("race day does not match the goal");

  // Continuous calendar: every date from start to race has exactly one entry, rest days included.
  if (workouts.length !== diffDays(plan.start_date, plan.end_date) + 1 || workouts[0]?.scheduled_date !== plan.start_date) issues.push("the calendar has gaps");

  const weeks = new Map<number, PlannedWorkout[]>();
  for (const w of workouts) weeks.set(w.week_number, [...(weeks.get(w.week_number) ?? []), w]);
  const full = [...weeks.entries()].filter(([, ws]) => ws.length === 7).sort((a, b) => a[0] - b[0]);
  for (const [n, ws] of full) {
    if (!ws.some((w) => w.workout_type === "rest")) issues.push(`week ${n} has no rest day`);
    const longs = ws.filter((w) => w.workout_type === "long").length;
    if (longs > 1 || (longs === 0 && !ws.some((w) => w.workout_type === "race"))) issues.push(`week ${n} has ${longs} long runs`);
    const runs = ws.filter(isRun).length;
    if (runs > ENGINE.maxRuns[input.experience] && !ws.some((w) => w.workout_type === "race")) issues.push(`week ${n} has too many runs for this experience level`);
    if (input.experience === "beginner" && ws.some((w) => ["intervals", "threshold", "hills"].includes(w.workout_type))) issues.push(`week ${n} contains an advanced session`);
  }

  // Volume: a loading week may not jump past the biggest of the previous four weeks by more than the configured limit.
  const volumes = full.map(([, ws]) => weeklyVolumes(ws).values().next().value ?? 0);
  volumes.forEach((v, n) => {
    if (n === 0) return;
    const recent = Math.max(...volumes.slice(Math.max(0, n - 4), n));
    if (v > recent + Math.max(recent * ENGINE.maxWeeklyIncrease, ENGINE.maxWeeklyIncreaseKm) + 0.01) issues.push(`weekly distance jumps from ${recent} km to ${v} km`);
    if (v > ENGINE.absolutePeakKm + 5) issues.push(`weekly distance of ${v} km is too high`);
  });
  const longs = workouts.filter((w) => w.workout_type === "long").map((w) => w.target_distance!);
  longs.forEach((km, n) => {
    if (km > ENGINE.longRun.capKm) issues.push(`a long run of ${km} km is too long`);
    if (n > 0 && km > Math.max(...longs.slice(Math.max(0, n - 4), n)) + ENGINE.longRun.maxStepKm + 1) issues.push(`the long run jumps to ${km} km`);
  });

  // Taper: the last seven days before the race must be clearly lighter than the peak.
  if (!opts.continuing || full.length >= 4) {
    const from = addDays(input.goal.raceDate, -7);
    const last = workouts.filter((w) => isRun(w) && w.workout_type !== "race" && w.scheduled_date >= from).reduce((a, w) => a + (w.target_distance ?? 0), 0);
    if (volumes.length && last > Math.max(...volumes) * 0.62 + 3) issues.push("there is no taper before race day");
    if (!opts.continuing && !workouts.some((w) => w.phase === "taper")) issues.push("the plan has no taper phase");
  }
  return issues;
}
