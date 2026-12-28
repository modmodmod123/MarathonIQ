import { describe, expect, it } from "vitest";
import type { StoredWorkout } from "@/lib/training/adapt";
import { addDays } from "@/lib/training/dates";
import { effortSplit, summarise, toCsv, trainingReport } from "@/lib/training/report";
import type { Activity } from "@/lib/training/stats";

const T = "2027-03-01";
const run = (daysAgo: number, km = 10, rpe: number | null = 3): Activity => ({ id: `${daysAgo}`, date: addDays(T, -daysAgo), km, seconds: km * 360, hr: null, rpe, type: "easy", title: "Easy run", source: "manual" });
const planned = (daysAgo: number, status: string) => ({ id: `w${daysAgo}`, scheduled_date: addDays(T, -daysAgo), workout_type: "easy", target_distance: 10, completion_status: status }) as unknown as StoredWorkout;

describe("training report", () => {
  it("splits running time by effort and never guesses missing scores", () => {
    expect(effortSplit([run(1, 10, 3), run(2, 10, 5), run(3, 20, 8), run(4, 50, null)])).toEqual({ easy: 25, moderate: 25, hard: 50, scored: 3, runs: 4 });
    expect(effortSplit([run(1, 10, null)])).toMatchObject({ easy: null, scored: 0, runs: 1 });
    expect(effortSplit([])).toMatchObject({ easy: null, runs: 0 });
  });
  it("counts today's session only once it is logged", () => {
    const at = (status: string) => summarise([], [planned(0, status), planned(1, "completed")], addDays(T, -6), T, T);
    expect(at("planned")).toMatchObject({ due: 1, done: 1 }); expect(at("completed")).toMatchObject({ due: 2, done: 2 });
  });
  it("works out runs a week and pace", () => expect(summarise([1, 3, 5, 8, 10, 12].map((n) => run(n)), [], addDays(T, -13), T, T)).toMatchObject({ runsPerWeek: 3, pace: 360, km: 60, longest: 10 }));
  it("puts each run in exactly one of the two periods", () => {
    const r = trainingReport({ today: T, activities: [run(0), run(27), run(28), run(55), run(56)], workouts: [], checkins: [] });
    expect([r.now.runs, r.before.runs]).toEqual([2, 2]);
  });
  it("warns about a clear jump in distance and stays quiet without data", () => {
    const more = [...Array.from({ length: 12 }, (_, n) => run(n * 2)), run(40), run(45)];
    expect(trainingReport({ today: T, activities: more, workouts: [], checkins: [] }).notes.join(" ")).toMatch(/rose clearly/);
    expect(trainingReport({ today: T, activities: [], workouts: [], checkins: [] }).notes).toEqual([]);
  });
  it("makes spreadsheet files that cannot run formulas", () => expect(toCsv([["=HYPERLINK(1)", 'a "b"', -3, null]])).toBe(`"'=HYPERLINK(1)","a ""b""","-3",""`));
});
