import { addDays, mondayOf } from "@/lib/training/dates";
import { generatePlan } from "@/lib/training/generate";
import type { RunnerInput } from "@/lib/training/types";
import { RUN_TYPES } from "@/lib/training/types";

/** Example runners for the public pages. Their plans come from the same engine as everyone else's. */
const START = mondayOf("2027-01-04");
const base: RunnerInput = {
  today: START, age: 41, experience: "novice", runsPerWeek: 3, weeklyKm: 24, longestKm: 10, typicalPace: 400, races: [{ distance: "10k", seconds: 3480, date: "2026-11-08" }], marathonsCompleted: 0,
  availableDays: [1, 3, 5, 6], longRunDay: 6, sessionMinutes: 60, longRunMinutes: 200, strengthAccess: "home", treadmillOnly: false, limitation: "none", hasInjuryHistory: false, fatigue: 2, sleepHours: 7, restingHr: null, maxHr: null, thresholdHr: null,
  recentLoggedWeeklyKm: null, recentLoggedLongestKm: null, goal: { type: "finish", raceName: "Spring marathon", raceDate: addDays(START, 20 * 7 - 1), targetSeconds: null, programmeWeeks: 20, intensity: "balanced" },
};
const EXAMPLES = [
  { id: "first", name: "First marathon", about: "Runs three times a week, about 24 km. Four days free. Wants to finish well.", input: base },
  { id: "faster", name: "Chasing a faster time", about: "Runs five times a week, about 52 km. Recent half marathon in 1:42.", input: { ...base, experience: "intermediate", age: 34, runsPerWeek: 5, weeklyKm: 52, longestKm: 21, races: [{ distance: "half", seconds: 6120, date: "2026-10-18" }], marathonsCompleted: 2, availableDays: [0, 1, 2, 3, 5, 6], sessionMinutes: 80, longRunMinutes: 200, goal: { ...base.goal, type: "improve" } } satisfies RunnerInput },
  { id: "return", name: "Managing an old injury", about: "Runs four times a week, about 30 km, and is careful with a calf that has been sore.", input: { ...base, age: 52, runsPerWeek: 4, weeklyKm: 30, longestKm: 13, availableDays: [0, 2, 4, 6], limitation: "managing", hasInjuryHistory: true, goal: { ...base.goal, intensity: "conservative" } } satisfies RunnerInput },
] as const;
export function examplePlans() {
  return EXAMPLES.map(({ input, ...e }) => {
    const plan = generatePlan(input), weeks = new Map<number, { week: number; km: number; long: number; phase: (typeof plan.workouts)[number]["phase"]; state: "future" }>();
    for (const w of plan.workouts) { const x = weeks.get(w.week_number) ?? { week: w.week_number, km: 0, long: 0, phase: w.phase, state: "future" as const }; if (RUN_TYPES.has(w.workout_type)) { x.km += w.target_distance ?? 0; if (w.workout_type === "long" || w.workout_type === "race") x.long = Math.max(x.long, w.target_distance ?? 0); } weeks.set(w.week_number, x); }
    return { ...e, assessment: plan.assessment, weeks: [...weeks.values()], week: (n: number) => plan.workouts.filter((w) => w.week_number === n) };
  });
}
