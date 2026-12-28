import { buildPaces, heartRateRange, type PaceZoneKey } from "./paces";
import type { Intensity, PaceSet, Phase, PlannedWorkout, RunnerInput, WorkoutType } from "./types";

/** Turns "a 9 km threshold session in week 8" into complete instructions. All copy for workouts lives here. */

export interface SessionContext {
  input: RunnerInput;
  paces: PaceSet;
  date: string;
  week: number;
  phase: Phase;
  /** 0 to 1 progress through the plan, used to lengthen the hard part gradually. */
  progress: number;
}

const half = (km: number) => Math.round(km * 2) / 2;
export const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);

const EFFORT: Record<PaceZoneKey, [number, number]> = {
  recovery: [2, 3], easy: [3, 4], marathon: [5, 6], tempo: [6, 7], threshold: [7, 8], interval: [8, 9],
};
const FEEL: Record<PaceZoneKey, string> = {
  recovery: "very relaxed, slower than feels necessary",
  easy: "relaxed enough to speak in full sentences",
  marathon: "steady and controlled, short sentences only",
  tempo: "comfortably hard, a few words at a time",
  threshold: "hard but even, a pace you could hold for about an hour in a race",
  interval: "hard, repeatable effort. The last repetition should match the first",
};

function base(ctx: SessionContext, type: WorkoutType, title: string, intensity: Intensity, km: number | null, zone: PaceZoneKey | null, paceFor = zone): PlannedWorkout {
  const pace = paceFor ? ctx.paces.zones[paceFor] ?? null : null;
  const hr = zone ? heartRateRange(ctx.input, zone) : null;
  const easyPace = ctx.paces.planningEasyPace;
  const speed = { rest: 1, easy: 1, moderate: 0.95, hard: 0.93 }[intensity];
  return {
    scheduled_date: ctx.date, week_number: ctx.week, phase: ctx.phase, workout_type: type, title, intensity,
    description: "", coaching_notes: "",
    target_distance: km, target_duration_seconds: km ? Math.round((km * easyPace * speed) / 60) * 60 : null,
    target_pace_min: pace?.min ?? null, target_pace_max: pace?.max ?? null, pace_estimated: true,
    effort_min: zone ? EFFORT[zone][0] : null, effort_max: zone ? EFFORT[zone][1] : null,
    hr_min: hr?.min ?? null, hr_max: hr?.max ?? null,
    warmup: "", main_set: "", recovery_intervals: null, cooldown: "",
  };
}
const easyStart = "Walk briskly for 3 minutes, then let the first kilometre be your slowest.";
const easyFinish = "Walk for 3 to 5 minutes. Add light calf and hip mobility if you are stiff.";

export function easyRun(ctx: SessionContext, km: number, withStrides = false): PlannedWorkout {
  return {
    ...base(ctx, "easy", withStrides ? "Easy run with strides" : "Easy run", "easy", km, "easy"),
    description: "Builds aerobic endurance while leaving you fresh for the key sessions of the week.",
    warmup: easyStart,
    main_set: `Run ${km} km ${FEEL.easy}.${withStrides ? " In the last 2 km add 5 relaxed strides of 20 seconds, walking or jogging for a minute between them. Quick feet, not a sprint." : ""}`,
    cooldown: easyFinish,
    coaching_notes: "If you cannot talk comfortably, slow down or walk for a minute. Running easy days too fast is the most common reason key sessions suffer.",
  };
}
export function recoveryRun(ctx: SessionContext, km: number): PlannedWorkout {
  return {
    ...base(ctx, "recovery", "Recovery run", "easy", km, "recovery"),
    description: "Gentle movement after a demanding day. It adds a little volume without adding stress.",
    warmup: "Start at walking pace and ease into a shuffle.", main_set: `Run ${km} km ${FEEL.recovery}.`, cooldown: easyFinish,
    coaching_notes: "There is no such thing as too slow today. If your legs still feel heavy after 10 minutes, turn it into a walk.",
  };
}
export function longRun(ctx: SessionContext, km: number, mpKm = 0): PlannedWorkout {
  const fuel = km * ctx.paces.planningEasyPace > 80 * 60;
  const walk = ctx.input.experience === "beginner";
  const main = mpKm > 0
    ? `Run ${half(km - mpKm)} km ${FEEL.easy}, then ${mpKm} km at marathon effort, ${FEEL.marathon}.`
    : `Run ${km} km ${FEEL.easy}.${walk ? " Planned walk breaks are welcome: try 1 minute of walking every 10 minutes from the start." : ""}`;
  return {
    ...base(ctx, "long", mpKm > 0 ? "Long run with marathon-pace finish" : "Long run", mpKm > 0 ? "moderate" : "easy", km, "easy"),
    description: mpKm > 0 ? "Teaches you to hold marathon effort on legs that already feel the distance." : "The most important run of your week. It builds the endurance the second half of a marathon asks for.",
    warmup: "Start slower than your easy pace for the first 2 km.", main_set: main,
    cooldown: "Walk for 5 to 10 minutes, then eat and drink within the hour.",
    coaching_notes: `${fuel ? "Practise race fuelling: take carbohydrate and fluid early and often, using products you may use on race day. " : ""}Finish feeling that you could have run a little further. The target pace covers the easy part only.`,
  };
}
export function marathonPaceRun(ctx: SessionContext, km: number): PlannedWorkout {
  const mp = Math.max(2, half(km * (0.45 + 0.2 * ctx.progress)));
  const ends = half((km - mp) / 2);
  return {
    ...base(ctx, "marathon_pace", "Marathon-pace run", "moderate", km, "marathon"),
    description: "Rehearses the rhythm you will hold on race day until it feels automatic.",
    warmup: `Run ${ends} km easy.`, main_set: `Run ${mp} km at marathon effort: ${FEEL.marathon}.`,
    cooldown: `Run ${half(km - mp - ends)} km easy, then walk for a few minutes.`,
    coaching_notes: "Settle into the slow end of the range and stay even. Wind, heat and hills all justify running by effort instead of pace.",
  };
}
export function tempoRun(ctx: SessionContext, km: number): PlannedWorkout {
  const t = Math.max(2, half(km * (0.35 + 0.15 * ctx.progress)));
  const ends = half((km - t) / 2);
  return {
    ...base(ctx, "tempo", "Tempo run", "hard", km, "tempo"),
    description: "Raises the pace you can sustain before fatigue builds quickly.",
    warmup: `Run ${ends} km easy, then 3 strides of 20 seconds.`, main_set: `Run ${t} km continuously at tempo effort: ${FEEL.tempo}.`,
    cooldown: `Run ${half(km - t - ends)} km easy.`,
    coaching_notes: "Start conservatively. If you are straining in the first half, ease back and finish evenly.",
  };
}
export function thresholdIntervals(ctx: SessionContext, km: number): PlannedWorkout {
  const rep = ctx.input.experience === "advanced" && ctx.progress > 0.5 ? 2 : 1;
  const reps = Math.max(3, Math.min(rep === 2 ? 5 : 8, Math.round((km * (0.35 + 0.12 * ctx.progress)) / rep)));
  const work = reps * rep, ends = half(Math.max(1, (km - work) / 2));
  return {
    ...base(ctx, "threshold", "Threshold intervals", "hard", km, "threshold"),
    description: "Accumulates time near your threshold with short breaks, for more quality at less cost than one continuous effort.",
    warmup: `Run ${ends} km easy, then 4 strides of 20 seconds.`, main_set: `Run ${reps} × ${rep} km at threshold effort: ${FEEL.threshold}.`,
    recovery_intervals: `${rep === 2 ? "2 minutes" : "75 seconds"} of easy jogging or walking between repetitions.`,
    cooldown: `Run easy to finish ${km} km in total.`,
    coaching_notes: "Every repetition should look the same. If pace drops by more than 10 seconds per kilometre, stop there and jog home.",
  };
}
export function intervalSession(ctx: SessionContext, km: number): PlannedWorkout {
  const rep = ctx.input.experience === "advanced" ? 1000 : 800;
  const reps = Math.max(4, Math.min(rep === 1000 ? 6 : 7, Math.round((km * 0.36 * 1000) / rep)));
  const ends = half(Math.max(1, (km - (reps * rep) / 1000) / 2.6));
  return {
    ...base(ctx, "intervals", "Intervals", "hard", km, "interval"),
    description: "Develops aerobic power and running economy, so marathon pace takes a smaller share of your capacity.",
    warmup: `Run ${ends} km easy, then leg swings and 4 strides of 20 seconds.`, main_set: `Run ${reps} × ${rep} m: ${FEEL.interval}.`,
    recovery_intervals: `Jog for ${rep === 1000 ? "2 minutes 30 seconds" : "2 minutes"} between repetitions.`,
    cooldown: `Run easy to finish ${km} km in total.`,
    coaching_notes: "Do this on a flat, even surface. Stop the session if anything feels sharp or one-sided.",
  };
}
export function hillSession(ctx: SessionContext, km: number): PlannedWorkout {
  const reps = Math.round(6 + 4 * Math.min(1, ctx.progress * 2));
  const where = ctx.input.treadmillOnly ? "at a 4 to 6% incline" : "up a steady hill of 4 to 6%";
  return {
    ...base(ctx, "hills", "Hill session", "hard", km, "interval", null),
    description: "Builds running strength and good form with less impact than fast running on the flat.",
    warmup: `Run ${half(km * 0.35)} km easy to reach your hill.`, main_set: `Run ${reps} × 45 seconds ${where} at a strong, controlled effort.`,
    recovery_intervals: ctx.input.treadmillOnly ? "Walk for 90 seconds at a flat incline." : "Walk or jog back down.",
    cooldown: `Run easy to finish ${km} km in total.`,
    coaching_notes: "Run tall with quick steps and look ahead, not at your feet. Pace is irrelevant on hills, so go by effort.",
  };
}
export function progressionRun(ctx: SessionContext, km: number): PlannedWorkout {
  const third = Math.max(1, half(km / 3));
  return {
    ...base(ctx, "progression", "Progression run", "moderate", km, "marathon", null),
    description: "Practises finishing stronger than you start, the most valuable habit in marathon pacing.",
    warmup: easyStart, main_set: `Run ${half(km - 2 * third)} km very easy, ${third} km easy, then ${third} km at a steady effort, finishing at 5 to 6 out of 10.`,
    cooldown: "Walk for 5 minutes.",
    coaching_notes: "Change gear gradually. If the final section feels like a race, the first part was too quick.",
  };
}
export function strengthSession(ctx: SessionContext): PlannedWorkout {
  const gym = ctx.input.strengthAccess === "gym";
  return {
    ...base(ctx, "strength", "Strength training", "easy", null, null), target_duration_seconds: 30 * 60, effort_min: 5, effort_max: 7,
    description: "Supports running economy and helps your legs tolerate higher mileage.",
    warmup: "5 minutes of brisk walking or cycling, then 10 bodyweight squats and 10 leg swings on each side.",
    main_set: gym
      ? "3 sets of 6 to 8: squat or leg press, Romanian deadlift, split squat on each leg, and standing calf raise. Finish with 2 × 30-second side planks on each side."
      : "3 sets of 10 to 12: split squat on each leg, single-leg glute bridge, step-up, and calf raise off a step. Finish with 2 × 30-second side planks on each side.",
    recovery_intervals: "Rest for 60 to 90 seconds between sets.", cooldown: "5 minutes of easy stretching.",
    coaching_notes: "Stop each set with two repetitions in reserve. This should support your running, not leave you sore for it.",
  };
}
export function mobilitySession(ctx: SessionContext): PlannedWorkout {
  return {
    ...base(ctx, "mobility", "Mobility session", "easy", null, null), target_duration_seconds: 20 * 60, effort_min: 1, effort_max: 3,
    description: "Keeps ankles, hips and back moving well. Entirely optional if you need the rest.",
    warmup: "Walk for 3 minutes.", main_set: "2 rounds of 45 seconds each: ankle rocks, hip-flexor lunge, 90/90 hip switches, thoracic rotations and hamstring sweeps.",
    cooldown: "Breathe slowly on your back for 2 minutes.", coaching_notes: "Move through a comfortable range. Nothing here should hurt.",
  };
}
export function crossTraining(ctx: SessionContext): PlannedWorkout {
  return {
    ...base(ctx, "cross_training", "Optional cross-training", "easy", null, "easy", null), target_duration_seconds: Math.min(45, ctx.input.sessionMinutes) * 60,
    description: "Low-impact aerobic work that builds fitness while giving your legs a break from the road.",
    warmup: "5 minutes very easy.", main_set: "Cycle, swim, row or use an elliptical at a conversational effort.", cooldown: "5 minutes very easy.",
    coaching_notes: "Optional. Skip it without guilt if you are tired, busy or sore.",
  };
}
export function restDay(ctx: SessionContext): PlannedWorkout {
  return {
    ...base(ctx, "rest", "Rest day", "rest", null, null),
    description: "Adaptation happens now. Training only works when you recover from it.",
    main_set: "No training. Gentle walking is fine.", coaching_notes: "Prioritise sleep, food and fluids.",
  };
}
export function raceDay(ctx: SessionContext, km: number): PlannedWorkout {
  const target = ctx.input.goal.targetSeconds;
  return {
    ...base(ctx, "race", ctx.input.goal.raceName, "hard", km, "marathon"),
    target_duration_seconds: target ?? Math.round(km * ctx.paces.planningEasyPace),
    description: "Race day. Everything you have built comes together here.",
    warmup: "Walk for 10 minutes and add a few gentle strides only if you plan to start quickly.",
    main_set: "Run the marathon. Hold back for the first 10 km, settle through halfway, and use what is left after 32 km.",
    cooldown: "Keep walking, stay warm, and take on fluids and food.",
    coaching_notes: "Open your Race-day centre for splits, fuelling and your checklist.",
    effort_min: 5, effort_max: 9,
  };
}
export { buildPaces };
