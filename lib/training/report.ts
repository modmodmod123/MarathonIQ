import type { StoredWorkout } from "./adapt";
import { addDays } from "./dates";
import { readiness, type Checkin } from "./readiness";
import { byWeek, isRunActivity, sessionLoad, type Activity } from "./stats";
import { RUN_TYPES } from "./types";

/** Time spent running by how hard it felt. Runs without an effort score are counted apart, never guessed. */
export function effortSplit(activities: Activity[]) {
  const runs = activities.filter((a) => isRunActivity(a) && a.seconds), scored = runs.filter((a) => a.rpe != null), total = scored.reduce((n, a) => n + a.seconds!, 0);
  const share = (min: number, max: number) => scored.filter((a) => a.rpe! >= min && a.rpe! <= max).reduce((n, a) => n + a.seconds!, 0) / total;
  if (!total) return { easy: null, moderate: null, hard: null, scored: 0, runs: runs.length };
  const easy = Math.round(share(1, 4) * 100), hard = Math.round(share(7, 10) * 100);
  return { easy, hard, moderate: Math.max(0, 100 - easy - hard), scored: scored.length, runs: runs.length };
}
/** Runs a week, average pace and session completion between two dates, both included. */
export function summarise(activities: Activity[], workouts: StoredWorkout[], from: string, to: string, today: string) {
  const items = activities.filter((a) => a.date >= from && a.date <= to), runs = items.filter(isRunActivity), timed = runs.filter((a) => a.km && a.seconds), loads = items.map(sessionLoad).filter((l) => l != null);
  // Today's session only counts once it is logged, so nobody starts the day behind.
  const due = workouts.filter((w) => w.scheduled_date >= from && w.scheduled_date <= to && w.workout_type !== "rest" && (w.scheduled_date < today || w.completion_status !== "planned"));
  const done = due.filter((w) => w.completion_status === "completed" || w.completion_status === "partial"), sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const weeks = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 864e5 + 1) / 7);
  return {
    from, to, km: Math.round(sum(runs.map((a) => a.km ?? 0)) * 10) / 10, seconds: sum(runs.map((a) => a.seconds ?? 0)), runs: runs.length, runsPerWeek: Math.round((runs.length / weeks) * 10) / 10,
    pace: timed.length ? Math.round(sum(timed.map((a) => a.seconds!)) / sum(timed.map((a) => a.km!))) : null, longest: Math.max(0, ...runs.map((a) => a.km ?? 0)),
    load: loads.length ? sum(loads) : null, due: due.length, done: done.length, plannedKm: Math.round(sum(due.filter((w) => RUN_TYPES.has(w.workout_type)).map((w) => w.target_distance ?? 0)) * 10) / 10, effort: effortSplit(items),
  };
}
export type Summary = ReturnType<typeof summarise>;

/** The last four weeks next to the four before. Observations are simple comparisons of logged training, not a diagnosis. */
export function trainingReport(d: { today: string; activities: Activity[]; workouts: StoredWorkout[]; checkins: Checkin[] }) {
  const { today } = d, from = addDays(today, -27), now = summarise(d.activities, d.workouts, from, today, today), before = summarise(d.activities, d.workouts, addDays(from, -28), addDays(from, -1), today);
  const mean = (a: string, b: string) => { const r = d.checkins.filter((c) => c.checkin_date >= a && c.checkin_date <= b).map(readiness).filter((x) => x != null); return r.length >= 3 ? Math.round(r.reduce((n, x) => n + x.score, 0) / r.length) : null; };
  const ready = mean(from, today), readyBefore = mean(before.from, before.to), notes: string[] = [];
  if (now.due >= 4) { const share = now.done / now.due; notes.push(share >= 0.85 ? "You did most of what was planned. That steadiness matters more than any single session." : share >= 0.6 ? "You did more than half of what was planned. If the same day keeps slipping, try changing your available days." : "Many planned sessions did not happen. A lighter week or fewer training days may fit your life better right now."); }
  if (before.km >= 10 && now.km > 0) { const change = now.km / before.km - 1; if (change > 0.3) notes.push("Your running distance rose clearly compared with the four weeks before. Watch for tiredness and keep easy days easy."); else if (change < -0.3) notes.push("You ran clearly less than in the four weeks before. Build back gradually and do not try to catch up."); else notes.push("Your running distance is steady compared with the four weeks before."); }
  if (now.effort.scored >= 4) notes.push(now.effort.easy! >= 70 ? "Most of your running time felt easy, which is what a marathon plan aims for." : "Less than 70% of your running time felt easy. Slowing your easy runs would leave more energy for the key sessions.");
  if (ready != null && readyBefore != null && ready <= readyBefore - 10) notes.push("Your check-ins point to lower readiness than before. Sleep and easier days are worth protecting.");
  if (now.runs && now.runs - now.effort.scored > now.runs / 2) notes.push("More than half of your runs have no effort score. Adding one makes this report more useful.");
  return { now, before, readiness: ready, readinessBefore: readyBefore, weeks: byWeek(d.activities, from, today), notes };
}
/** Quotes every cell and defuses values a spreadsheet would run as a formula. */
export const toCsv = (rows: (string | number | null)[][]) => rows.map((r) => r.map((c) => { const s = c == null ? "" : String(c); return `"${(/^[=+\-@\t\r]/.test(s) && typeof c !== "number" ? `'${s}` : s).replaceAll('"', '""')}"`; }).join(",")).join("\r\n");
