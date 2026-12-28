import type { RunnerInput } from "@/lib/training/types";

export function runner(over: Omit<Partial<RunnerInput>, "goal"> & { goal?: Partial<RunnerInput["goal"]> } = {}): RunnerInput {
  const { goal, ...rest } = over;
  return {
    today: "2027-01-04", age: 34, experience: "intermediate", runsPerWeek: 4, weeklyKm: 40, longestKm: 16, typicalPace: 345,
    races: [{ distance: "half", seconds: 6300, date: "2026-11-08" }], marathonsCompleted: 1,
    availableDays: [0, 1, 2, 3, 5, 6], longRunDay: 6, sessionMinutes: 75, longRunMinutes: 210, strengthAccess: "gym", treadmillOnly: false,
    limitation: "none", hasInjuryHistory: false, fatigue: 2, sleepHours: 7.5, restingHr: 52, maxHr: { value: 188, type: "measured" }, thresholdHr: null,
    recentLoggedWeeklyKm: null, recentLoggedLongestKm: null, ...rest,
    goal: { type: "target_time", raceName: "Test Marathon", raceDate: "2027-05-23", targetSeconds: 13500, programmeWeeks: 20, intensity: "balanced", ...goal },
  };
}
