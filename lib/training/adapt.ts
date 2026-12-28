import { ENGINE } from "./config";
import { addDays, diffDays, weekday } from "./dates";
import { readiness, type Checkin } from "./readiness";
import type { CompletionStatus, PainReport, PlannedWorkout, WorkoutType } from "./types";
import { QUALITY_TYPES, RUN_TYPES } from "./types";
import { validateSchedule } from "./validate";

export interface StoredWorkout extends PlannedWorkout { id: string; completion_status: CompletionStatus; adjusted?: boolean }
export interface StoredResult {
  workout_id: string;
  completion_status: CompletionStatus;
  perceived_effort: number | null;
  actual_distance: number | null;
  pain_reported: PainReport;
}
export type Change =
  | { type: "make_easy"; workoutId: string }
  | { type: "scale"; workoutId: string; factor: number }
  | { type: "rest"; workoutId: string }
  | { type: "move"; workoutId: string; toDate: string }
  | { type: "shift_pace"; workoutId: string; factor: number };

export type AdaptationLevel = 1 | 2 | 3 | 4 | 5;
export interface Proposal {
  level: AdaptationLevel;
  rule: string;
  title: string;
  reason: string;
  changes: Change[];
}
export interface AdaptInput {
  today: string;
  workouts: StoredWorkout[];
  results: StoredResult[];
  checkins: Checkin[];
  availableDays: number[];
}

const isQuality = (w: PlannedWorkout) => QUALITY_TYPES.has(w.workout_type);
const isRun = (w: PlannedWorkout) => RUN_TYPES.has(w.workout_type) && w.workout_type !== "race";
export const NO_CHANGE: Proposal = { level: 1, rule: "on_track", title: "No change needed", reason: "Your recent training and check-ins look consistent with the plan.", changes: [] };

/**
 * Looks at recent training and check-ins and returns the single most important recommendation.
 * It only ever proposes. It never adds distance to make up for missed work, and one good day never raises intensity.
 */
export function assess({ today, workouts, results, checkins, availableDays }: AdaptInput): Proposal {
  const byId = new Map(results.map((r) => [r.workout_id, r]));
  const sorted = [...workouts].sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  const upcoming = sorted.filter((w) => w.scheduled_date >= today && w.completion_status === "planned");
  const within = (days: number) => upcoming.filter((w) => diffDays(today, w.scheduled_date) < days);
  const recentCheckins = checkins.filter((c) => { const d = diffDays(c.checkin_date, today); return d >= 0 && d <= 6; })
    .sort((a, b) => b.checkin_date.localeCompare(a.checkin_date));
  const past = (days: number) => sorted.filter((w) => w.scheduled_date < today && diffDays(w.scheduled_date, today) <= days);
  const recentResults = sorted.filter((w) => w.scheduled_date <= today && diffDays(w.scheduled_date, today) <= 6).map((w) => byId.get(w.id)).filter((r) => r != null);

  // Level 5: stop first, ask questions later. No diagnosis is attempted.
  const pains = [...recentCheckins.filter((c) => diffDays(c.checkin_date, today) <= 3).map((c) => c.pain_reported), ...recentResults.slice(-3).map((r) => r.pain_reported)];
  if (pains.includes("urgent")) {
    return { level: 5, rule: "urgent_symptoms", title: "Stop training and get medical help",
      reason: "You reported a symptom that needs prompt medical attention, such as chest pain, fainting or unusual breathlessness. Please contact a doctor or emergency services now. Do not train until a professional has cleared you.", changes: [] };
  }
  if (pains.includes("altered_stride")) {
    return { level: 5, rule: "pain_altering_stride", title: "Pause running and have this assessed",
      reason: "You reported pain that changes how you run. Running through it can make things worse. We suggest pausing the plan and seeing a physiotherapist or doctor before you return.", changes: [] };
  }

  const scores = recentCheckins.map((c) => ({ date: c.checkin_date, r: readiness(c) })).filter((x) => x.r != null);
  const lowDays = scores.slice(0, 3).filter((x) => x.r!.score < ENGINE.adapt.lowReadiness);
  const niggles = pains.filter((p) => p === "niggle").length;

  // Level 4: a large share of recent training was missed. Restart from a lower load rather than catching up.
  const due = past(14).filter(isRun);
  const missed = due.filter((w) => w.completion_status === "planned" || w.completion_status === "skipped");
  if (due.length >= 5 && missed.length / due.length >= ENGINE.adapt.missedShareForReset) {
    const next = within(14).filter(isRun);
    const alreadyReset = next.filter((w) => w.adjusted).length >= next.length / 2;
    if (next.length && !alreadyReset) {
      return { level: 4, rule: "missed_block", title: "Ease back in over the next two weeks",
        reason: `${missed.length} of your last ${due.length} runs did not happen, which is part of normal life. Going straight back to full distance raises the risk of injury, so we suggest reducing the next two weeks by ${Math.round((1 - ENGINE.adapt.resetVolumeFactor) * 100)}% and keeping the first week easy. Missed distance is not added back.`,
        changes: next.flatMap((w): Change[] => [...(isQuality(w) && diffDays(today, w.scheduled_date) < 7 ? [{ type: "make_easy" as const, workoutId: w.id }] : []), { type: "scale", workoutId: w.id, factor: ENGINE.adapt.resetVolumeFactor }]) };
    }
  }

  // Level 3: fatigue on several days, or a niggle that has come back.
  if (lowDays.length >= 2 || niggles >= 2) {
    const next = within(5).filter((w) => isRun(w) && w.intensity !== "easy");
    const soon = within(3).filter(isRun)[0];
    const changes: Change[] = [...next.map((w): Change => ({ type: "make_easy", workoutId: w.id })),
      ...(soon && soon.workout_type !== "long" && !next.includes(soon) ? [{ type: "rest" as const, workoutId: soon.id }] : [])];
    const why = niggles >= 2 ? "You have mentioned a niggle more than once this week." : `Your readiness was low on ${lowDays.length} of your last ${Math.min(3, scores.length)} check-ins${lowDays[0].r!.drivers.length ? `, mainly ${lowDays[0].r!.drivers.slice(0, 2).join(" and ")}` : ""}.`;
    if (changes.length) return { level: 3, rule: niggles >= 2 ? "recurring_niggle" : "accumulated_fatigue", title: "Take a few easier days", reason: `${why} Backing off for a few days costs no fitness and usually brings better sessions afterwards.${niggles >= 2 ? " If it does not settle, see a physiotherapist." : ""}`, changes };
  }

  // Level 2: hard sessions keep feeling harder than intended.
  const quality = sorted.filter((w) => isQuality(w) && byId.has(w.id) && w.scheduled_date <= today && diffDays(w.scheduled_date, today) <= 21).slice(-3).map((w) => ({ w, r: byId.get(w.id)! }));
  const hard = quality.filter(({ w, r }) => r.completion_status === "partial" || (r.perceived_effort ?? 0) >= Math.min(10, (w.effort_max ?? 8) + 2));
  if (hard.length >= 2) {
    const next = within(10).filter((w) => isQuality(w) && !w.adjusted);
    if (next.length) return { level: 2, rule: "sessions_too_hard", title: "Shorten your next key sessions", reason: `${hard.length} of your last ${quality.length} key sessions were cut short or felt much harder than planned. Reducing the next ones by ${Math.round((1 - ENGINE.adapt.strugglingVolumeFactor) * 100)}% should let you finish them well.`, changes: next.map((w) => ({ type: "scale", workoutId: w.id, factor: ENGINE.adapt.strugglingVolumeFactor })) };
  }

  // Level 2: today is a hard day and today's check-in is low.
  const todays = upcoming.find((w) => w.scheduled_date === today);
  const now = scores.find((x) => x.date === today);
  if (todays && isRun(todays) && todays.intensity !== "easy" && now && now.r!.score < ENGINE.adapt.lowReadiness) {
    return { level: 2, rule: "low_today", title: "Swap today's session for an easy run", reason: `Your readiness estimate today is ${now.r!.score} out of 100. A hard session is unlikely to help, so run easily instead. The rest of your week stays as it is.`, changes: [{ type: "make_easy", workoutId: todays.id }] };
  }

  // Level 2: a long run was missed this week and there is room to fit it in, in place of an easier session.
  const missedLong = past(3).find((w) => w.workout_type === "long" && w.completion_status !== "completed" && w.completion_status !== "partial" && !w.adjusted);
  if (missedLong) {
    const sameWeek = upcoming.filter((w) => w.week_number === missedLong.week_number);
    for (const slot of sameWeek) {
      if (isQuality(slot) || slot.workout_type === "long" || slot.workout_type === "race" || !availableDays.includes(weekday(slot.scheduled_date))) continue;
      const changes: Change[] = [{ type: "move", workoutId: missedLong.id, toDate: slot.scheduled_date }];
      if (!checkChanges(workouts, changes, { today, availableDays }).issues.length) {
        return { level: 2, rule: "missed_long_run", title: "Move your long run", reason: `You missed ${missedLong.scheduled_date}'s long run and still have room this week. It would replace a lighter session, so your total does not go up.`, changes };
      }
    }
  }

  // Level 2: sustained evidence of progress, never a single good day.
  const month = past(28).filter(isRun);
  const done = month.filter((w) => w.completion_status === "completed").length;
  const comfortable = month.filter((w) => isQuality(w) && w.target_pace_min != null).map((w) => ({ w, r: byId.get(w.id) }))
    .filter(({ w, r }) => r?.completion_status === "completed" && r.perceived_effort != null && r.perceived_effort < (w.effort_min ?? 6) && (r.actual_distance ?? 0) >= (w.target_distance ?? 0) * 0.95);
  if (month.length >= 12 && done / month.length >= 0.85 && comfortable.length >= 3 && !niggles && !lowDays.length && scores.length >= 2) {
    const next = within(21).filter((w) => isQuality(w) && w.target_pace_min != null && !w.adjusted);
    if (next.length) return { level: 2, rule: "improving", title: "Nudge your key-session paces", reason: `You completed ${done} of ${month.length} runs over four weeks, and ${comfortable.length} key sessions felt easier than planned. We suggest training about 1% faster for three weeks. A recent race result would give a better estimate.`, changes: next.map((w) => ({ type: "shift_pace", workoutId: w.id, factor: 1 - ENGINE.adapt.improvingPaceGain })) };
  }
  return NO_CHANGE;
}

const half = (n: number) => Math.round(n * 2) / 2;
function toEasy(w: StoredWorkout): StoredWorkout {
  const long = w.workout_type === "long";
  const km = w.target_distance ? (long ? w.target_distance : Math.max(ENGINE.minRunKm, half(w.target_distance * 0.75))) : null;
  return {
    ...w, workout_type: long ? "long" : "easy", title: long ? "Long run" : "Easy run", intensity: "easy", target_distance: km,
    target_duration_seconds: km && w.target_distance && w.target_duration_seconds ? Math.round((w.target_duration_seconds * km) / w.target_distance / 60) * 60 : w.target_duration_seconds,
    target_pace_min: null, target_pace_max: null, hr_min: null, hr_max: null, effort_min: 2, effort_max: 4,
    description: "An easier session in place of a demanding one, so you can absorb recent training.",
    warmup: "Walk briskly for 3 minutes, then start slowly.", main_set: `Run ${km} km relaxed enough to speak in full sentences.`,
    recovery_intervals: null, cooldown: "Walk for 3 to 5 minutes.", coaching_notes: "There is no pace target today. Cut it short if you do not feel better after 15 minutes.",
  };
}
const toRest = (w: StoredWorkout): StoredWorkout => ({
  ...w, workout_type: "rest" as WorkoutType, title: "Rest day", intensity: "rest", target_distance: null, target_duration_seconds: null, target_pace_min: null, target_pace_max: null,
  effort_min: null, effort_max: null, hr_min: null, hr_max: null, description: "An extra rest day to help you recover.", warmup: "", main_set: "No training. Gentle walking is fine.",
  recovery_intervals: null, cooldown: "", coaching_notes: "Prioritise sleep, food and fluids.",
});
/** Scale the written instructions with the distance, so text and target never disagree. */
function scaled(w: StoredWorkout, factor: number): StoredWorkout {
  if (!w.target_distance) return w;
  const km = Math.max(ENGINE.minRunKm, half(w.target_distance * factor));
  const plain = w.workout_type === "easy" || w.workout_type === "recovery" || (w.workout_type === "long" && w.intensity === "easy");
  const main = plain
    ? w.main_set.replace(/Run [\d.]+ km/, `Run ${km} km`)
    : `${w.main_set} Shortened: do about ${Math.round(factor * 100)}% of this main set, for ${km} km in total.`;
  return { ...w, target_distance: km, target_duration_seconds: w.target_duration_seconds ? Math.round((w.target_duration_seconds * km) / w.target_distance / 60) * 60 : null, main_set: main };
}

/** Pure: returns only the workouts that end up different. Throws when a change points at something it may not touch. */
export function applyChanges(workouts: StoredWorkout[], changes: Change[], today: string): StoredWorkout[] {
  const map = new Map(workouts.map((w) => [w.id, w]));
  const touched = new Set<string>();
  for (const c of changes) {
    const w = map.get(c.workoutId);
    if (!w) throw new Error("That session is no longer in your plan.");
    if (w.completion_status !== "planned") throw new Error(`"${w.title}" on ${w.scheduled_date} already has a result.`);
    if (w.workout_type === "race") throw new Error("Race day can only be changed by editing your marathon goal.");
    touched.add(w.id);
    if (c.type === "move") {
      if (c.toDate < today) throw new Error("A session cannot be moved into the past.");
      const other = [...map.values()].find((x) => x.scheduled_date === c.toDate && x.id !== w.id);
      if (!other) throw new Error("That date is outside your plan.");
      if (other.completion_status !== "planned") throw new Error("That date already has a logged session.");
      if (other.workout_type === "race") throw new Error("That is your race day.");
      // Swap, so no day ever holds two sessions and weekly distance stays the same.
      touched.add(other.id);
      map.set(w.id, { ...w, scheduled_date: other.scheduled_date, week_number: other.week_number, phase: other.phase });
      const swapped = { ...other, scheduled_date: w.scheduled_date, week_number: w.week_number, phase: w.phase };
      // The lighter session lands on a past date: it becomes a rest day instead of looking like a second missed run.
      map.set(other.id, w.scheduled_date < today ? toRest(swapped) : swapped);
    } else {
      if (w.scheduled_date < today) throw new Error("Past sessions cannot be changed.");
      if (c.type === "make_easy") map.set(w.id, toEasy(w));
      else if (c.type === "rest") map.set(w.id, toRest(w));
      else if (c.type === "scale") {
        if (!(c.factor >= 0.4 && c.factor <= 1)) throw new Error("Distance can only be reduced, by up to 60%.");
        map.set(w.id, scaled(w, c.factor));
      } else {
        if (!(c.factor >= 0.98 && c.factor <= 1.1)) throw new Error("That pace change is too large.");
        if (w.target_pace_min && w.target_pace_max) map.set(w.id, { ...w, target_pace_min: Math.round(w.target_pace_min * c.factor), target_pace_max: Math.round(w.target_pace_max * c.factor) });
      }
    }
  }
  return [...touched].map((id) => map.get(id)!);
}

/** Dry-run a set of changes against the whole schedule. New problems block it; problems that were already there do not. */
export function checkChanges(workouts: StoredWorkout[], changes: Change[], ctx: { today: string; availableDays: number[] }): { updated: StoredWorkout[]; issues: string[] } {
  let updated: StoredWorkout[];
  try { updated = applyChanges(workouts, changes, ctx.today); } catch (e) { return { updated: [], issues: [(e as Error).message] }; }
  const after = new Map(workouts.map((w) => [w.id, w]));
  updated.forEach((w) => after.set(w.id, w));
  const race = workouts.find((w) => w.workout_type === "race")?.scheduled_date ?? addDays(ctx.today, 400);
  const opts = { availableDays: ctx.availableDays, raceDate: race };
  const before = new Set(validateSchedule(workouts, opts));
  const issues = validateSchedule([...after.values()], opts).filter((i) => !before.has(i));
  if (changes.some((c) => c.type === "move")) {
    const [a, b] = updated;
    if (a && b && a.week_number !== b.week_number && Math.abs((a.target_distance ?? 0) - (b.target_distance ?? 0)) > 8) issues.push("moving this session to another week would change your weekly distance too much");
  }
  return { updated, issues };
}
