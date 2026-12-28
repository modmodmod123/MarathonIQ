import { addDays, addMonths, diffDays, firstOfMonth, mondayOf } from "./dates";
import type { StoredWorkout } from "./adapt";
import { readiness, type Checkin } from "./readiness";
import type { DataSourceName, PainReport, RacePerformance, WorkoutType } from "./types";
import { RUN_TYPES } from "./types";

/** One completed run, from a logged workout or from running history. */
export interface Activity {
  id: string;
  date: string;
  km: number | null;
  seconds: number | null;
  hr: number | null;
  rpe: number | null;
  type: WorkoutType | "run";
  title: string;
  source: DataSourceName;
  /** Known for runs from a device or file. */
  startedAt?: string | null;
  device?: string | null;
  /** Other places the same run also came from. */
  also?: { source: DataSourceName; device?: string | null }[];
  workoutId?: string;
  notes?: string | null;
  pain?: PainReport;
}
export const isRunActivity = (a: Activity) => a.type === "run" || RUN_TYPES.has(a.type as WorkoutType);
/** How far apart two records are, from 0 to 1, or null when they cannot be the same run. */
function gap(a: Activity, b: Activity): number | null {
  if (a.date !== b.date || !isRunActivity(a) || !isRunActivity(b)) return null;
  if (a.startedAt && b.startedAt) return Math.abs(Date.parse(a.startedAt) - Date.parse(b.startedAt)) <= 15 * 60_000 ? 0 : null;
  const [x, y] = a.km != null && b.km != null ? [a.km, b.km] : [a.seconds, b.seconds];
  if (!x || !y) return null;
  const g = Math.abs(x - y) / Math.max(x, y);
  return g <= 0.2 ? g : null;
}
/**
 * A run can arrive twice: logged by hand and synced, or from two devices. It counts once, and the runner's own entry wins.
 * Two entries from the same place are never merged, so two runs in a day stay two runs.
 */
export function mergeActivities(items: Activity[]): Activity[] {
  const devices = ["garmin", "polar", "whoop", "file_import", "strava", "apple_health"] as const;
  const out = items.filter((a) => !(devices as readonly string[]).includes(a.source));
  for (const source of devices) {
    const group = items.filter((a) => a.source === source), used = new Set<Activity>(), taken = new Set<number>(), known = out.length;
    const byDate = new Map<string, number[]>();
    for (let i = 0; i < known; i++) byDate.set(out[i].date, [...(byDate.get(out[i].date) ?? []), i]);
    const pairs = group.flatMap((a) => (byDate.get(a.date) ?? []).flatMap((i) => { const g = gap(out[i], a); return g == null ? [] : [{ a, i, g }]; })).sort((x, y) => x.g - y.g);
    for (const { a, i } of pairs) {
      if (used.has(a) || taken.has(i)) continue;
      used.add(a); taken.add(i);
      const o = out[i];
      out[i] = { ...o, km: o.km ?? a.km, seconds: o.seconds ?? a.seconds, hr: o.hr ?? a.hr, startedAt: o.startedAt ?? a.startedAt, also: [...(o.also ?? []), { source: a.source, device: a.device }] };
    }
    out.push(...group.filter((a) => !used.has(a)));
  }
  return out;
}
/** The device run on this day that best matches the planned distance, if the runner has not logged it yet. */
export function syncedRunFor(activities: Activity[], date: string, targetKm: number | null) {
  const runs = activities.filter((a) => a.date === date && !a.workoutId && a.source !== "manual" && a.type === "run" && (a.km || a.seconds));
  return runs.sort((a, b) => Math.abs((a.km ?? 0) - (targetKm ?? 0)) - Math.abs((b.km ?? 0) - (targetKm ?? 0)))[0] ?? null;
}
const total = (xs: (number | null)[]) => Math.round(xs.reduce<number>((a, b) => a + (b ?? 0), 0) * 10) / 10;

/** Session load = minutes × perceived effort. Null when either is missing, never filled in. */
export const sessionLoad = (a: Activity) => (a.seconds != null && a.rpe != null ? Math.round((a.seconds / 60) * a.rpe) : null);

export interface Bucket { start: string; km: number; runs: number; longest: number; load: number | null; pace: number | null; hr: number | null }
function bucket(start: string, items: Activity[]): Bucket {
  const runs = items.filter(isRunActivity);
  const timed = runs.filter((a) => a.km && a.seconds);
  const loads = items.map(sessionLoad).filter((l) => l != null);
  const withHr = runs.filter((a) => a.hr && a.seconds);
  const time = withHr.reduce((a, b) => a + b.seconds!, 0);
  return {
    start, km: total(runs.map((a) => a.km)), runs: runs.length, longest: Math.max(0, ...runs.map((a) => a.km ?? 0)),
    load: loads.length ? loads.reduce((a, b) => a + b, 0) : null,
    pace: timed.length ? Math.round(timed.reduce((a, b) => a + b.seconds!, 0) / timed.reduce((a, b) => a + b.km!, 0)) : null,
    hr: time ? Math.round(withHr.reduce((a, b) => a + b.hr! * b.seconds!, 0) / time) : null,
  };
}
export function byWeek(activities: Activity[], from: string, to: string): Bucket[] {
  const out: Bucket[] = [];
  for (let m = mondayOf(from); m <= to; m = addDays(m, 7)) out.push(bucket(m, activities.filter((a) => a.date >= m && a.date < addDays(m, 7) && a.date >= from && a.date <= to)));
  return out;
}
export function byMonth(activities: Activity[], from: string, to: string): Bucket[] {
  const out: Bucket[] = [];
  for (let m = firstOfMonth(from); m <= to; m = addMonths(m, 1)) out.push(bucket(m, activities.filter((a) => a.date.slice(0, 7) === m.slice(0, 7) && a.date >= from && a.date <= to)));
  return out;
}

/** Four-week average, only when logging covers at least three of those weeks. */
export function recentBase(activities: Activity[], today: string) {
  const runs = activities.filter((a) => isRunActivity(a) && a.km && a.date <= today && diffDays(a.date, today) < 28);
  const weeks = new Set(runs.map((a) => Math.floor(diffDays(a.date, today) / 7)));
  if (weeks.size < 3) return { weeklyKm: null, longestKm: null };
  return { weeklyKm: total(runs.map((a) => a.km)) / 4, longestKm: Math.max(...runs.map((a) => a.km!)) };
}

export function weekSummary(workouts: StoredWorkout[], activities: Activity[], today: string) {
  const start = mondayOf(today), end = addDays(start, 6);
  const mine = workouts.filter((w) => w.scheduled_date >= start && w.scheduled_date <= end);
  const sessions = mine.filter((w) => w.workout_type !== "rest");
  const planned = total(mine.filter((w) => RUN_TYPES.has(w.workout_type)).map((w) => w.target_distance));
  const done = total(activities.filter((a) => isRunActivity(a) && a.date >= start && a.date <= end).map((a) => a.km));
  const completed = sessions.filter((w) => w.completion_status === "completed" || w.completion_status === "partial").length;
  return { start, end, planned, done, remaining: Math.max(0, Math.round((planned - done) * 10) / 10), percent: planned ? Math.min(100, Math.round((done / planned) * 100)) : 0, sessions: sessions.length, completed };
}

export interface ScoreCategory { key: string; label: string; score: number | null; explanation: string }
export interface MarathonIqScore { overall: number | null; categories: ScoreCategory[] }

/**
 * Marathon IQ Score: a motivational progress indicator, not a physiological or medical measurement.
 * A category stays empty until there is enough real data, and the total needs at least three categories.
 */
export function marathonIqScore(d: { today: string; workouts: StoredWorkout[]; activities: Activity[]; checkins: Checkin[]; races: RacePerformance[]; predictions: { first: number; latest: number } | null; longRunTargetKm: number | null }): MarathonIqScore {
  const { today } = d;
  const due = d.workouts.filter((w) => w.scheduled_date < today && diffDays(w.scheduled_date, today) <= 28 && RUN_TYPES.has(w.workout_type));
  const done = due.filter((w) => w.completion_status === "completed" || w.completion_status === "partial");
  const clamp = (n: number) => Math.round(Math.min(100, Math.max(0, n)));
  const runs = d.activities.filter((a) => isRunActivity(a) && a.date <= today);

  const consistency = due.length >= 4 ? clamp((done.length / due.length) * 100) : null;
  const plannedKm = total(due.map((w) => w.target_distance));
  const doneIds = new Set(done.map((w) => w.id));
  const actualKm = total(d.activities.filter((a) => a.workoutId && doneIds.has(a.workoutId)).map((a) => a.km));
  // Running far beyond the plan is not better adherence, so it counts against the score just as undershooting does.
  const adherence = due.length >= 4 && plannedKm > 0 ? clamp(100 - Math.abs(1 - actualKm / plannedKm) * 100) : null;
  const longest = Math.max(0, ...runs.filter((a) => diffDays(a.date, today) <= 42).map((a) => a.km ?? 0));
  const endurance = longest > 0 && d.longRunTargetKm ? clamp((longest / d.longRunTargetKm) * 100) : null;
  const performance = d.predictions ? clamp(60 + ((d.predictions.first - d.predictions.latest) / d.predictions.first) * 800) : null;
  const recent = d.checkins.filter((c) => { const n = diffDays(c.checkin_date, today); return n >= 0 && n < 14; });
  const ready = recent.map(readiness).filter((r) => r != null);
  const recovery = ready.length >= 3 ? clamp(Math.min(1, recent.length / 10) * 50 + (ready.reduce((a, r) => a + r.score, 0) / ready.length) * 0.5) : null;

  const categories: ScoreCategory[] = [
    { key: "consistency", label: "Training consistency", score: consistency, explanation: consistency == null ? "Appears after your first four planned runs." : `${done.length} of ${due.length} planned runs done in the last 4 weeks.` },
    { key: "endurance", label: "Endurance development", score: endurance, explanation: endurance == null ? "Appears once you log a run." : `Longest run in 6 weeks is ${Math.round((longest / d.longRunTargetKm!) * 100)}% of your plan's longest run.` },
    { key: "performance", label: "Performance progress", score: performance, explanation: performance == null ? "Appears once you have two race results to compare." : "Change in your estimated marathon time between race results." },
    { key: "recovery", label: "Recovery habits", score: recovery, explanation: recovery == null ? "Appears after three check-ins in two weeks." : `${recent.length} check-ins in 14 days, combined with how recovered you reported feeling.` },
    { key: "adherence", label: "Programme adherence", score: adherence, explanation: adherence == null ? "Appears after your first four planned runs." : "How closely the distance you ran matched the plan." },
  ];
  const known = categories.filter((c) => c.score != null);
  return { categories, overall: known.length >= 3 ? Math.round(known.reduce((a, c) => a + c.score!, 0) / known.length) : null };
}
