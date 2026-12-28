import { ENGINE } from "./config";
import { addDays, DAY_NAMES, diffDays, mondayOf, weekday } from "./dates";
import { buildPaces, predictMarathon } from "./paces";
import { tuneRotation, tuneWorkouts } from "./race";
import * as S from "./sessions";
import type { Assessment, ExperienceLevel, GeneratedPlan, PaceSet, Phase, PlannedWorkout, RunnerInput, WorkoutType } from "./types";
import { PlanError, RUN_TYPES } from "./types";
import { validatePlan } from "./validate";

export interface GenerateOptions {
  /** Set when rebuilding part-way through a programme: shorter horizons are allowed and week numbers carry on. */
  continuing?: boolean;
  weekOffset?: number;
}
export const PROGRAMMES = [12, 16, 20, 24, 26, 52] as const;
const half = (km: number) => Math.round(km * 2) / 2;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

interface WeekSpec { phase: Phase; volume: number; long: number; kind: "load" | "recovery" | "taper" | "race" }
interface Shape { weeks: WeekSpec[]; peakKm: number; peakLong: number }

const isCautious = (i: RunnerInput) => i.limitation !== "none" || (i.fatigue ?? 0) >= 4 || (i.sleepHours ?? 8) < 6;

/** How many days a week this runner should run, given habit, experience and availability. */
export function runDays(i: RunnerInput) {
  const cap = ENGINE.maxRuns[i.experience] - (i.limitation === "limiting" ? 1 : 0);
  const habit = i.runsPerWeek == null ? ENGINE.minRunDays + (i.experience === "beginner" ? 0 : 1) : i.runsPerWeek + 1;
  return clamp(Math.min(habit, i.availableDays.length, 6), ENGINE.minRunDays, Math.max(ENGINE.minRunDays, cap));
}

function phaseSplit(build: number, continuing: boolean): Phase[] {
  if (build <= 0) return [];
  if (continuing && build < 8) {
    const peak = build >= 3 ? 1 : 0;
    return [...Array(build - peak).fill("specific"), ...Array(peak).fill("peak")] as Phase[];
  }
  const peak = Math.max(1, Math.min(4, Math.round(build * 0.14)));
  const specific = Math.max(1, Math.min(10, Math.round(build * 0.3)));
  const aerobic = Math.max(1, Math.round((build - peak - specific) * 0.48));
  const base = Math.max(1, build - peak - specific - aerobic);
  return [...Array(base).fill("base"), ...Array(aerobic).fill("aerobic"), ...Array(specific).fill("specific"), ...Array(peak).fill("peak")] as Phase[];
}

/** Weekly volume and long-run curve for a programme of n weeks. */
function shapePlan(i: RunnerInput, paces: PaceSet, n: number, runs: number, startKm: number, continuing: boolean, damp: number): Shape {
  const g = i.goal;
  const early = weekday(g.raceDate) <= 2;
  const taper: number[] = [...(n >= 14 ? ENGINE.taperFactors.long : n >= 5 ? ENGINE.taperFactors.short : []), ...(early && n > 3 ? [0.4] : [])];
  const build = Math.max(0, n - 1 - taper.length);
  const phases = phaseSplit(build, continuing);
  const cautious = isCautious(i);
  const every = cautious || (i.age ?? 0) >= 50 ? ENGINE.recoveryWeekEveryCautious : ENGINE.recoveryWeekEvery;

  const easy = paces.planningEasyPace;
  const sessionCap = (i.sessionMinutes * 60) / easy;
  const longCap = Math.min(ENGINE.longRun.capKm, ENGINE.longRun.capSeconds[i.experience] / easy, (i.longRunMinutes * 60) / easy);
  const capacity = longCap + sessionCap * (runs - 1);
  const preference = { conservative: 0.9, balanced: 1, ambitious: 1.1 }[g.intensity];
  const ceiling = Math.min(ENGINE.absolutePeakKm, capacity, Math.max(ENGINE.peakWeeklyKm[i.experience] * preference * (cautious ? 0.9 : 1), Math.min(startKm * 1.1, ENGINE.absolutePeakKm)));

  const isRecovery = (w: number) => (w + 1) % every === 0 && w < build - 1;
  const loads = Math.max(1, phases.filter((_, w) => !isRecovery(w)).length - 1);
  const rateCap = (ENGINE.growth[i.experience] + ENGINE.growthPreference[g.intensity] - (cautious ? ENGINE.growthCautionPenalty : 0)) * damp;
  const stepKm = ENGINE.minGrowthKm[g.intensity] * damp * (cautious ? 0.8 : 1);
  // Spread growth over the time available so a long programme does not peak half a year early.
  const spreadStep = (ceiling - startKm) / loads;

  const share = ENGINE.longRun.share[runs];
  let volume = Math.min(startKm, capacity);
  const known = i.recentLoggedLongestKm ?? i.longestKm;
  let long = clamp(Math.min(known ?? startKm * 0.4, volume * share), ENGINE.minRunKm, longCap);
  const longTarget = Math.min(longCap, ceiling * share);
  const weeks: WeekSpec[] = [];
  let first = true;
  phases.forEach((phase, w) => {
    if (isRecovery(w)) {
      weeks.push({ phase, volume: volume * ENGINE.recoveryWeekFactor, long: Math.max(ENGINE.minRunKm, long * 0.75), kind: "recovery" });
      return;
    }
    if (!first) {
      const grown = Math.min(Math.max(volume * rateCap, stepKm), Math.max(0.5, spreadStep * 1.15));
      volume = Math.min(ceiling, volume + (ceiling > volume ? grown : 0));
      const longStep = Math.min(ENGINE.longRun.maxStepKm * damp, Math.max(1, (longTarget - long) / Math.max(1, (loads - weeks.filter((x) => x.kind === "load").length + 1) * 0.8)));
      long = Math.min(longCap, volume * share, long + Math.max(0, longStep));
    }
    first = false;
    weeks.push({ phase, volume, long, kind: "load" });
  });
  const peakKm = weeks.length ? Math.max(...weeks.map((w) => w.volume)) : volume;
  const peakLong = weeks.length ? Math.max(...weeks.map((w) => w.long)) : long;
  taper.forEach((f) => weeks.push({ phase: "taper", volume: peakKm * f * damp, long: Math.max(ENGINE.minRunKm, peakLong * (f > 0.7 ? 0.68 : f > 0.5 ? 0.45 : 0.3) * damp), kind: "taper" }));
  weeks.push({ phase: "race", volume: peakKm * ENGINE.raceWeekFactor * damp, long: 0, kind: "race" });
  return { weeks, peakKm, peakLong };
}

const gap = (a: number, b: number) => Math.min((a - b + 7) % 7, (b - a + 7) % 7);
function combos(items: number[], k: number): number[][] {
  if (k === 0) return [[]];
  return items.flatMap((x, idx) => combos(items.slice(idx + 1), k - 1).map((c) => [x, ...c]));
}
/** Choose running days and hard days so that demanding sessions are always separated by an easier day. */
export function layoutWeek(available: number[], longDay: number, runs: number, quality: number) {
  const others = available.filter((d) => d !== longDay);
  let best = { days: others.slice(0, runs - 1), quality: [] as number[], score: -Infinity };
  for (const days of combos(others, Math.min(runs - 1, others.length))) {
    let q: number[] = [];
    let qScore = -1;
    for (let k = Math.min(quality, days.length); k >= 0 && !q.length; k--) {
      for (const set of combos(days, k)) {
        const hard = [...set, longDay];
        const minGap = Math.min(7, ...hard.flatMap((a, x) => hard.slice(x + 1).map((b) => gap(a, b))));
        if (k > 0 && minGap < 2) continue;
        if (minGap > qScore) { q = set; qScore = minGap; }
      }
    }
    const all = [...days, longDay].sort((a, b) => a - b);
    const adjacent = all.filter((d) => all.includes((d + 1) % 7)).length;
    const afterLong = days.includes((longDay + 1) % 7) ? 1 : 0;
    const beforeLong = days.includes((longDay + 6) % 7) ? 0.5 : 0;
    const score = q.length * 10 + Math.max(0, qScore) - adjacent * 2 - afterLong - beforeLong;
    if (score > best.score) best = { days, quality: q, score };
  }
  // Strongest separation from the long run first, because weeks with one hard day use the first entry.
  best.quality.sort((a, b) => gap(b, longDay) - gap(a, longDay) || a - b);
  return best;
}

const ROTATION: Record<ExperienceLevel, Partial<Record<Phase, WorkoutType[]>>> = {
  beginner: { aerobic: ["progression"], specific: ["marathon_pace", "progression"], peak: ["marathon_pace"], taper: ["marathon_pace"] },
  novice: { aerobic: ["progression", "tempo", "hills"], specific: ["marathon_pace", "tempo"], peak: ["marathon_pace"], taper: ["marathon_pace"] },
  intermediate: { base: ["hills", "progression"], aerobic: ["threshold", "progression", "tempo", "hills"], specific: ["marathon_pace", "threshold", "marathon_pace", "tempo"], peak: ["marathon_pace", "threshold"], taper: ["marathon_pace"] },
  advanced: { base: ["hills", "tempo", "progression"], aerobic: ["intervals", "threshold", "hills", "tempo"], specific: ["marathon_pace", "threshold", "marathon_pace", "intervals"], peak: ["marathon_pace", "threshold"], taper: ["marathon_pace", "threshold"] },
};
function qualityCount(i: RunnerInput, phase: Phase, kind: WeekSpec["kind"], runs: number, week: number) {
  if (phase === "race") return 0;
  let n = ROTATION[i.experience][phase] ? 1 : 0;
  const two = (i.experience === "advanced" || i.experience === "intermediate") && runs >= 5 && phase !== "base" && i.goal.intensity !== "conservative";
  if (two && kind === "load") n = 2;
  if (isCautious(i)) n = week < 4 ? 0 : Math.min(n, 1);
  return n;
}
function buildQuality(ctx: S.SessionContext, type: WorkoutType, km: number): PlannedWorkout {
  // Impact-heavy sessions are swapped for steadier ones when the runner reports an injury they are managing.
  const t = ctx.input.limitation !== "none" && (type === "hills" || type === "intervals") ? "progression" : type;
  switch (t) {
    case "marathon_pace": return S.marathonPaceRun(ctx, km);
    case "tempo": return S.tempoRun(ctx, km);
    case "threshold": return S.thresholdIntervals(ctx, km);
    case "intervals": return S.intervalSession(ctx, km);
    case "hills": return S.hillSession(ctx, km);
    default: return S.progressionRun(ctx, km);
  }
}

function weekWorkouts(i: RunnerInput, paces: PaceSet, spec: WeekSpec, monday: string, index: number, total: number, runs: number, counters: Record<string, number>, offset: number, layout: ReturnType<typeof layoutWeek>): PlannedWorkout[] {
  const ctxFor = (d: number): S.SessionContext => ({
    input: i, paces, date: addDays(monday, d), week: index + 1 + offset, phase: spec.phase, progress: total > 1 ? index / (total - 1) : 1,
  });
  const out: (PlannedWorkout | null)[] = Array(7).fill(null);
  const sessionCap = Math.max(ENGINE.minRunKm, Math.floor(((i.sessionMinutes * 60) / paces.planningEasyPace) * 2) / 2);

  if (spec.kind === "race") {
    const race = weekday(i.goal.raceDate);
    const usable = i.availableDays.filter((d) => d <= race - 2).slice(-3);
    usable.forEach((d, n) => { out[d] = S.easyRun(ctxFor(d), clamp(half(spec.volume / Math.max(2, usable.length)), ENGINE.minRunKm, Math.min(8, sessionCap)), n === usable.length - 1); });
    out[race] = S.raceDay(ctxFor(race), ENGINE.marathonKm);
    return out.slice(0, race + 1).map((w, d) => w ?? S.restDay(ctxFor(d)));
  }

  const nQuality = qualityCount(i, spec.phase, spec.kind, runs, index);
  const longKm = half(spec.long);
  const remaining = Math.max(ENGINE.minRunKm * (runs - 1), spec.volume - longKm);
  const average = remaining / (runs - 1);

  // Long run, with marathon-pace work every other loading week once the base is there.
  const mpPhase = spec.phase === "specific" || spec.phase === "peak";
  let mp = 0;
  if (mpPhase && spec.kind === "load" && longKm >= 16 && !isCautious(i)) {
    counters.longs = (counters.longs ?? 0) + 1;
    const portion = { beginner: 0.1, novice: 0.18, intermediate: 0.28, advanced: 0.35 }[i.experience];
    if (counters.longs % 2 === 0) mp = Math.max(2, Math.round(longKm * portion));
  }
  out[i.longRunDay] = S.longRun(ctxFor(i.longRunDay), longKm, mp);

  const rotation = tuneRotation(ROTATION[i.experience][spec.phase] ?? [], spec.phase, i);
  let used = 0;
  layout.quality.slice(0, nQuality).forEach((d) => {
    const type = rotation[(counters[spec.phase] ?? 0) % rotation.length];
    counters[spec.phase] = (counters[spec.phase] ?? 0) + 1;
    const km = clamp(half(average * 1.15), Math.min(4, sessionCap), Math.min(16, sessionCap));
    out[d] = buildQuality(ctxFor(d), type, km);
    used += out[d]!.target_distance!;
  });
  const easyDays = layout.days.filter((d) => !out[d]);
  const each = easyDays.length ? (remaining - used) / easyDays.length : 0;
  easyDays.forEach((d, n) => {
    const km = clamp(half(each), ENGINE.minRunKm, Math.min(sessionCap, Math.max(ENGINE.minRunKm, longKm)));
    const afterLong = d === (i.longRunDay + 1) % 7;
    out[d] = afterLong ? S.recoveryRun(ctxFor(d), Math.max(ENGINE.minRunKm, half(km * 0.8))) : S.easyRun(ctxFor(d), km, n === 0 && nQuality === 0 && !isCautious(i));
  });

  // Support work goes only on spare available days, always leaving at least one complete rest day.
  const spare = i.availableDays.filter((d) => !out[d]).sort((a, b) => gap(b, i.longRunDay) - gap(a, i.longRunDay));
  let slots = Math.min(spare.length, 6 - out.filter(Boolean).length);
  const support: ((c: S.SessionContext) => PlannedWorkout)[] = spec.kind === "taper" ? [S.mobilitySession]
    : [S.strengthSession, i.hasInjuryHistory || i.limitation !== "none" ? S.crossTraining : S.mobilitySession];
  for (const make of support) {
    if (slots <= 0) break;
    const d = spare.shift()!;
    out[d] = make(ctxFor(d));
    slots--;
  }
  return out.map((w, d) => w ?? S.restDay(ctxFor(d)));
}

const trainingKm = (ws: PlannedWorkout[]) => S.sum(ws.filter((w) => RUN_TYPES.has(w.workout_type) && w.workout_type !== "race").map((w) => w.target_distance ?? 0));

export function weeksUntil(today: string, raceDate: string, continuing = false) {
  // Starting on Friday or later leaves almost nothing of the week, so a new plan counts from next Monday.
  const first = !continuing && weekday(today) >= 4 ? addDays(mondayOf(today), 7) : mondayOf(today);
  return Math.floor(diffDays(first, mondayOf(raceDate)) / 7) + 1;
}

/** Shortest programme on offer that builds a sensible long run from this starting point. */
export function recommendWeeks(i: RunnerInput, paces: PaceSet, runs: number, startKm: number) {
  const need = Math.min(26, (ENGINE.longRun.capSeconds[i.experience] / paces.planningEasyPace) * 0.92, ((i.longRunMinutes * 60) / paces.planningEasyPace) * 0.97);
  for (const n of PROGRAMMES) if (shapePlan(i, paces, n, runs, startKm, false, 1).peakLong >= need) return n;
  return 52;
}

export function generatePlan(i: RunnerInput, options: GenerateOptions = {}): GeneratedPlan {
  const continuing = options.continuing ?? false;
  const days = [...new Set(i.availableDays)].sort((a, b) => a - b);
  if (days.length < ENGINE.minRunDays) throw new PlanError("availability", "Marathon training needs at least 3 available days a week. Add another day in your availability.");
  if (!days.includes(i.longRunDay)) throw new PlanError("availability", `Your long-run day (${DAY_NAMES[i.longRunDay]}) is not one of your available days.`);
  if (i.age != null && i.age < 18) throw new PlanError("goal", "Marathon IQ plans are for runners aged 18 or over.");
  const input: RunnerInput = { ...i, availableDays: days };
  if (diffDays(i.today, i.goal.raceDate) <= 0) throw new PlanError("goal", "Your race date has passed. Set a new marathon goal to continue.");

  const available = weeksUntil(i.today, i.goal.raceDate, continuing);
  const base = i.recentLoggedWeeklyKm ?? i.weeklyKm;
  const min = continuing ? 1 : base == null || base < ENGINE.lowBaseKm ? ENGINE.minWeeksLowBase : ENGINE.absoluteMinWeeks;
  if (available < min) {
    throw new PlanError("goal", `There are ${Math.max(0, available)} training weeks before ${i.goal.raceDate}. From your current base we need at least ${min} to prepare sensibly. Choose a later marathon.`);
  }

  const assumptions: string[] = [];
  const warnings: string[] = [];
  const prediction = predictMarathon(input);
  const paces = buildPaces(input, prediction);
  const runs = runDays(input);
  let startKm = base ?? ENGINE.assumedWeeklyKm[i.experience];
  if (base == null) assumptions.push(`Weekly distance is unknown, so we start from a cautious ${startKm} km.`);
  if (i.longestKm == null && i.recentLoggedLongestKm == null) assumptions.push("Longest recent run is unknown, so long runs start short.");
  if (paces.basis !== "race") assumptions.push("No race result from the last 12 months, so faster sessions use effort instead of pace.");
  if (i.limitation === "limiting") {
    startKm *= 0.8;
    warnings.push("You reported a limitation that currently affects your running. Please have it assessed by a qualified professional before you start. The first weeks are reduced and contain no hard sessions.");
  } else if (i.limitation === "managing") warnings.push("Because you are managing an injury, the first four weeks have no hard sessions, and hills and intervals are left out.");
  if ((i.fatigue ?? 0) >= 4) warnings.push("You reported high fatigue, so the plan starts gently with more frequent recovery weeks.");
  startKm = Math.max(startKm, runs * ENGINE.minRunKm);

  const weeks = Math.min(available, i.goal.programmeWeeks);
  const recommended = continuing ? weeks : recommendWeeks(input, paces, runs, startKm);
  if (!continuing) {
    if (weeks < i.goal.programmeWeeks) assumptions.push(`Your race is ${available} weeks away, so the ${i.goal.programmeWeeks}-week programme is shortened to fit.`);
    if (weeks < recommended) warnings.push(`From your current base we would recommend about ${recommended} weeks. This ${weeks}-week plan builds as far as is sensible, so aim to finish comfortably and consider a later race.`);
  }
  if (prediction && i.goal.targetSeconds && i.goal.targetSeconds < prediction.seconds * (1 - ENGINE.goalPaceTolerance)) {
    warnings.push("Your target time is faster than your current results suggest. Marathon-pace sessions use your current fitness for now, and will move towards your target as new results support it.");
  }

  const raceMonday = mondayOf(i.goal.raceDate);
  const firstMonday = addDays(raceMonday, -7 * (weeks - 1));
  const start = firstMonday < i.today ? i.today : firstMonday;

  let issues: string[] = [];
  for (const damp of [1, 0.85, 0.7, 0.5]) {
    const shape = shapePlan(input, paces, weeks, runs, startKm, continuing, damp);
    const counters: Record<string, number> = {};
    // One layout for the whole plan: lighter weeks use a subset of the same hard days, so weeks never clash at the Sunday to Monday join.
    const layout = layoutWeek(days, i.longRunDay, runs, Math.max(...shape.weeks.map((w, n) => qualityCount(input, w.phase, w.kind, runs, n))));
    const longs: number[] = [];
    const built: PlannedWorkout[][] = [];
    const volumes: number[] = [];
    shape.weeks.forEach((spec, w) => {
      // Minimum run lengths and rounding can push a week over its target, so measure what was built and trim to the allowed increase.
      const recent = Math.max(0, ...volumes.slice(-4));
      const allowed = w === 0 ? Infinity : recent + Math.max(recent * ENGINE.maxWeeklyIncrease, ENGINE.maxWeeklyIncreaseKm) * 0.98;
      const trimmed = { ...spec };
      if (longs.length) trimmed.long = Math.min(trimmed.long, Math.max(...longs.slice(-4)) + ENGINE.longRun.maxStepKm);
      let before = { ...counters };
      let week = weekWorkouts(input, paces, trimmed, addDays(firstMonday, w * 7), w, weeks, runs, counters, options.weekOffset ?? 0, layout);
      for (let tries = 0; trainingKm(week) > allowed && tries < 12; tries++) {
        const over = trainingKm(week) - allowed;
        trimmed.volume = Math.min(trimmed.volume, trainingKm(week)) - over;
        if (trimmed.volume - trimmed.long < ENGINE.minRunKm * (runs - 1)) trimmed.long = Math.max(ENGINE.minRunKm, trimmed.long - Math.max(0.5, over));
        for (const k of Object.keys(counters)) delete counters[k];
        Object.assign(counters, before);
        before = { ...counters };
        week = weekWorkouts(input, paces, trimmed, addDays(firstMonday, w * 7), w, weeks, runs, counters, options.weekOffset ?? 0, layout);
      }
      const kept = week.filter((x) => x.scheduled_date >= start);
      if (kept.length === 7) volumes.push(trainingKm(week));
      built.push(kept);
      const longKm = kept.find((x) => x.workout_type === "long")?.target_distance;
      if (longKm) longs.push(longKm);
    });
    const { workouts, focus } = tuneWorkouts(built.flat(), input);
    const weekly = new Map<number, number>();
    for (const w of workouts) if (RUN_TYPES.has(w.workout_type) && w.workout_type !== "race") weekly.set(w.week_number, (weekly.get(w.week_number) ?? 0) + (w.target_distance ?? 0));
    const longest = Math.max(0, ...longs);
    const phases: Assessment["phases"] = [];
    shape.weeks.forEach((w) => { const last = phases.at(-1); if (last?.phase === w.phase) last.weeks++; else phases.push({ phase: w.phase, weeks: 1 }); });
    const extra = !continuing && longest < 24 ? [`The longest run in this plan is ${longest} km, limited by your available time and starting point. Expect to walk some of the later kilometres.`] : [];
    const quality = Math.max(...shape.weeks.map((w, n) => qualityCount(input, w.phase, w.kind, runs, n)));
    const plan: GeneratedPlan = {
      plan_name: `${i.goal.raceName}: ${weeks}-week plan`, start_date: start, end_date: i.goal.raceDate, workouts,
      assessment: {
        summary: `${runs} runs a week, building from about ${Math.round(startKm)} km to ${Math.round(Math.max(...weekly.values()))} km with a longest run of ${longest} km.`,
        runsPerWeek: runs, startingWeeklyKm: Math.round(startKm), peakWeeklyKm: Math.round(Math.max(...weekly.values())), longestRunKm: longest,
        weeks, qualityPerWeek: quality, paces, assumptions, warnings: [...warnings, ...extra], recommendedWeeks: recommended, phases, prediction, raceFocus: focus,
      },
    };
    issues = validatePlan(plan, input, { continuing });
    if (!issues.length) return plan;
  }
  throw new PlanError("invalid", `We could not build a plan that passes our safety checks: ${issues[0]}`);
}
