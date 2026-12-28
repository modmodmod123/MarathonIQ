import { describe, expect, it } from "vitest";
import { addDays, diffDays, weekday } from "@/lib/training/dates";
import { generatePlan, layoutWeek } from "@/lib/training/generate";
import { PlanError, QUALITY_TYPES, RUN_TYPES, type ExperienceLevel, type RunnerInput } from "@/lib/training/types";
import { validatePlan, weeklyVolumes } from "@/lib/training/validate";
import { runner } from "./fixtures";

/** Small deterministic random generator so a failure can always be reproduced. */
function rng(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function randomRunner(seed: number): RunnerInput {
  const r = rng(seed), pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)], maybe = <T,>(v: T) => (r() < 0.25 ? null : v);
  const experience = pick<ExperienceLevel>(["beginner", "novice", "intermediate", "advanced"]);
  const lvl = ["beginner", "novice", "intermediate", "advanced"].indexOf(experience);
  const days = [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.65);
  while (days.length < 3) { const d = Math.floor(r() * 7); if (!days.includes(d)) days.push(d); }
  const today = addDays("2027-01-04", Math.floor(r() * 7));
  const half = 7800 - lvl * 900 + Math.floor(r() * 1200);
  return runner({
    today, experience, age: maybe(20 + Math.floor(r() * 55)), runsPerWeek: maybe(1 + Math.floor(r() * 7)), weeklyKm: maybe(Math.round(r() * (20 + lvl * 28))),
    longestKm: maybe(Math.round(2 + r() * (8 + lvl * 8))), typicalPace: maybe(480 - lvl * 50), races: r() < 0.5 ? [] : [{ distance: "half", seconds: half, date: addDays(today, -Math.floor(r() * 400)) }],
    availableDays: days, longRunDay: pick(days), sessionMinutes: pick([30, 45, 60, 90, 120]), longRunMinutes: pick([90, 150, 210, 300]),
    strengthAccess: pick(["none", "home", "gym"] as const), limitation: pick(["none", "none", "managing", "limiting"] as const), hasInjuryHistory: r() < 0.3,
    fatigue: maybe(1 + Math.floor(r() * 5)), sleepHours: maybe(4 + r() * 5),
    goal: { raceDate: addDays(today, 90 + Math.floor(r() * 400)), programmeWeeks: pick([12, 16, 20, 24, 26, 52]), targetSeconds: maybe(half * 2.1), intensity: pick(["conservative", "balanced", "ambitious"] as const) },
  });
}

describe("generatePlan", () => {
  it("passes every safety check for 3,000 varied runners", () => {
    const failures: string[] = [];
    for (let seed = 1; seed <= 3000; seed++) {
      const input = randomRunner(seed);
      try {
        const plan = generatePlan(input);
        const issues = validatePlan(plan, input);
        if (issues.length) failures.push(`${seed}: ${issues[0]}`);
      } catch (e) {
        if (!(e instanceof PlanError) || e.code === "invalid") failures.push(`${seed}: ${(e as Error).message}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("produces different plans for different runners", () => {
    const a = generatePlan(runner());
    const b = generatePlan(runner({ experience: "beginner", weeklyKm: 14, longestKm: 7, races: [], typicalPace: null, availableDays: [1, 3, 5], longRunDay: 5, goal: { type: "finish", targetSeconds: null } }));
    expect(a.assessment.peakWeeklyKm).toBeGreaterThan(b.assessment.peakWeeklyKm + 15);
    expect(new Set(b.workouts.filter((w) => w.workout_type !== "rest" && w.workout_type !== "race").map((w) => weekday(w.scheduled_date)))).toEqual(new Set([1, 3, 5]));
  });

  it("never gives beginners advanced sessions or a target pace without evidence", () => {
    const plan = generatePlan(runner({ experience: "beginner", weeklyKm: 15, longestKm: 8, races: [], typicalPace: null, goal: { targetSeconds: null, type: "finish" } }));
    expect(plan.workouts.some((w) => ["intervals", "threshold", "hills"].includes(w.workout_type))).toBe(false);
    expect(plan.workouts.every((w) => w.target_pace_min === null)).toBe(true);
    expect(plan.workouts.filter((w) => RUN_TYPES.has(w.workout_type)).every((w) => w.effort_min != null)).toBe(true);
    expect(plan.assessment.prediction).toBeNull();
  });

  it("includes every phase in order and ends on race day", () => {
    const plan = generatePlan(runner());
    expect(plan.assessment.phases.map((p) => p.phase)).toEqual(["base", "aerobic", "specific", "peak", "taper", "race"]);
    expect(plan.workouts.at(-1)).toMatchObject({ workout_type: "race", scheduled_date: "2027-05-23" });
  });

  it("tapers: each of the last two training weeks is lighter than the peak", () => {
    const plan = generatePlan(runner());
    const v = [...weeklyVolumes(plan.workouts).values()];
    const peak = Math.max(...v);
    expect(v.at(-3)!).toBeLessThan(peak * 0.85);
    expect(v.at(-2)!).toBeLessThan(peak * 0.65);
    expect(v.at(-1)!).toBeLessThan(peak * 0.4);
  });

  it("removes hard sessions early on for a runner managing an injury", () => {
    const plan = generatePlan(runner({ limitation: "managing" }));
    expect(plan.workouts.filter((w) => w.week_number <= 4 && QUALITY_TYPES.has(w.workout_type))).toHaveLength(0);
    expect(plan.workouts.some((w) => w.workout_type === "hills" || w.workout_type === "intervals")).toBe(false);
    expect(plan.assessment.warnings.length).toBeGreaterThan(0);
  });

  it("starts from logged training rather than from the original questionnaire", () => {
    const plan = generatePlan(runner({ weeklyKm: 60, recentLoggedWeeklyKm: 25 }));
    expect(plan.assessment.startingWeeklyKm).toBe(25);
  });

  it("explains itself when a plan is not sensible", () => {
    expect(() => generatePlan(runner({ goal: { raceDate: "2027-02-14" } }))).toThrow(/later marathon/);
    expect(() => generatePlan(runner({ availableDays: [1, 6], longRunDay: 6 }))).toThrow(/at least 3/);
    expect(() => generatePlan(runner({ age: 16 }))).toThrow(/18/);
    expect(() => generatePlan(runner({ goal: { raceDate: "2026-12-01" } }))).toThrow(/passed/);
  });

  it("warns when a target is out of reach and trains at current fitness instead", () => {
    const plan = generatePlan(runner({ goal: { targetSeconds: 10800 } }));
    expect(plan.assessment.warnings.join(" ")).toMatch(/faster than your current results/);
    expect(plan.assessment.paces.zones.marathon!.min).toBeGreaterThan(10800 / 42.195 + 20);
  });

  it("can rebuild a plan close to the race, keeping week numbers", () => {
    const plan = generatePlan(runner({ today: "2027-04-27" }), { continuing: true, weekOffset: 16 });
    expect(plan.workouts[0].week_number).toBe(17);
    expect(plan.workouts[0].scheduled_date).toBe("2027-04-27");
    expect(diffDays(plan.start_date, plan.end_date) + 1).toBe(plan.workouts.length);
  });

  it("rebuilds safely at every distance from the race", () => {
    for (let n = 1; n < 130; n++) {
      const input = runner({ today: addDays("2027-05-23", -n) });
      expect(validatePlan(generatePlan(input, { continuing: true, weekOffset: 3 }), input, { continuing: true })).toEqual([]);
    }
  });
});

describe("layoutWeek", () => {
  it("separates hard days", () => {
    const { quality } = layoutWeek([0, 1, 2, 3, 4, 5, 6], 6, 6, 2);
    expect(quality).toHaveLength(2);
    expect(quality.every((d) => d !== 0 && d !== 5)).toBe(true);
    expect(Math.abs(quality[0] - quality[1])).toBeGreaterThanOrEqual(2);
  });
  it("drops hard days that cannot be separated", () => expect(layoutWeek([4, 5, 6], 5, 3, 2).quality).toHaveLength(0));
});

describe("validatePlan", () => {
  const input = runner(), good = generatePlan(input);
  const broken = (edit: (p: typeof good) => void) => { const p = structuredClone(good); edit(p); return validatePlan(p, input).join("; "); };
  it("accepts the original", () => expect(validatePlan(good, input)).toEqual([]));
  it("catches duplicates", () => expect(broken((p) => { p.workouts[3].scheduled_date = p.workouts[2].scheduled_date; })).toMatch(/two sessions/));
  it("catches unavailable days", () => expect(broken((p) => { p.workouts[4] = { ...p.workouts[3], scheduled_date: p.workouts[4].scheduled_date }; })).toMatch(/unavailable/));
  it("catches volume spikes", () => expect(broken((p) => { p.workouts.filter((w) => w.week_number === 6 && w.target_distance).forEach((w) => { w.target_distance! *= 2; }); })).toMatch(/jumps/));
  it("catches a missing race", () => expect(broken((p) => { p.workouts.pop(); })).toMatch(/race day/));
  it("catches empty instructions", () => expect(broken((p) => { p.workouts[1].main_set = ""; })).toMatch(/no instructions/));
});
