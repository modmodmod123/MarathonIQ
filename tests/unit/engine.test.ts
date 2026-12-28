import { describe, expect, it } from "vitest";
import { applyChanges, assess, checkChanges, type StoredResult, type StoredWorkout } from "@/lib/training/adapt";
import { addDays, ageOn, addMonths, mondayOf, todayIn, weekday } from "@/lib/training/dates";
import { generatePlan } from "@/lib/training/generate";
import { fuelSchedule, splits } from "@/lib/training/pacing";
import { fitnessFromRace, heartRateRange, isPlausibleRace, paceAtFraction, predictMarathon } from "@/lib/training/paces";
import { readiness, type Checkin } from "@/lib/training/readiness";
import { byWeek, marathonIqScore, recentBase, weekSummary, type Activity } from "@/lib/training/stats";
import { QUALITY_TYPES, RUN_TYPES } from "@/lib/training/types";
import { fromDisplayPace, formatClock, formatPace, formatPaceRange, kgToLb, lbToKg, localiseText, parseClock, toDisplayDistance } from "@/lib/units";
import { runner } from "./fixtures";

describe("units", () => {
  it("converts distance, pace and weight both ways", () => {
    expect(toDisplayDistance(42.195, "imperial")).toBeCloseTo(26.219, 3);
    expect(formatPace(300, "imperial")).toBe("8:03 /mi");
    expect(fromDisplayPace(482.8032, "imperial")).toBeCloseTo(300);
    expect(lbToKg(kgToLb(70))).toBeCloseTo(70);
    expect(formatPaceRange(300, 330, "metric")).toBe("5:00–5:30 /km");
  });
  it("parses times strictly", () => {
    expect(parseClock("1:45:30")).toBe(6330);
    expect(parseClock("45:30")).toBe(2730);
    expect(parseClock("75:00")).toBe(4500);
    expect(parseClock("50", "minutes")).toBe(3000);
    for (const bad of ["", "50", "1:75:00", "5:7", "abc", "-5:00", "4:60"]) expect(parseClock(bad)).toBeNull();
  });
  it("formats clocks without rounding up to :60", () => { expect(formatClock(3599.6)).toBe("1:00:00"); expect(formatClock(65)).toBe("1:05"); });
  it("rewrites instructions in miles", () => expect(localiseText("Run 8 km easy, then 4 × 1 km", "imperial")).toBe("Run 5 mi easy, then 4 × 0.6 mi"));
});

describe("dates", () => {
  it("handles weeks, months and ages", () => {
    expect(weekday("2027-01-04")).toBe(0);
    expect(mondayOf("2027-01-10")).toBe("2027-01-04");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-01");
    expect(ageOn("1990-06-15", "2027-06-14")).toBe(36);
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
  it("uses the runner's own midnight", () => {
    const t = new Date("2027-01-04T23:30:00Z");
    expect(todayIn("Europe/Dublin", t)).toBe("2027-01-04");
    expect(todayIn("Asia/Tokyo", t)).toBe("2027-01-05");
    expect(todayIn("Not/AZone", t)).toBe("2027-01-04");
  });
});

describe("paces", () => {
  it("matches published fitness values", () => {
    // Daniels' tables give 50 for a 19:57 5K and a 3:10:49 marathon.
    expect(fitnessFromRace(5, 1197)).toBeCloseTo(50, 0);
    expect(fitnessFromRace(42.195, 11449)).toBeCloseTo(50, 0);
  });
  it("gets faster with intensity", () => expect(paceAtFraction(50, 0.9)).toBeLessThan(paceAtFraction(50, 0.7)));
  it("orders zones from slow to fast for a wide range of runners", () => {
    for (let half = 4200; half <= 10500; half += 300) {
      const { zones: z } = generatePlan(runner({ weeklyKm: 45, races: [{ distance: "half", seconds: half, date: "2026-12-01" }], goal: { targetSeconds: null, type: "finish" } })).assessment.paces;
      const order = [z.recovery!, z.easy!, z.marathon!, z.tempo!, z.threshold!];
      for (let n = 1; n < order.length; n++) expect(order[n].min, `${half} zone ${n}`).toBeLessThan(order[n - 1].min);
      for (const r of Object.values(z)) expect(r.min).toBeLessThanOrEqual(r.max);
    }
  });
  it("rejects impossible results", () => { expect(isPlausibleRace("5k", 600)).toBe(false); expect(isPlausibleRace("half", 6300)).toBe(true); });
  it("only uses heart rate it can trust", () => {
    expect(heartRateRange({ restingHr: 50, maxHr: { value: 190, type: "estimated" }, thresholdHr: null }, "easy")).toBeNull();
    expect(heartRateRange({ restingHr: 50, maxHr: { value: 190, type: "measured" }, thresholdHr: null }, "easy")).toEqual({ min: 131, max: 151 });
  });
});

describe("predictMarathon", () => {
  const at = (o: Parameters<typeof runner>[0]) => predictMarathon(runner(o));
  it("needs a race from the last year", () => {
    expect(at({ races: [] })).toBeNull();
    expect(at({ races: [{ distance: "10k", seconds: 2700, date: "2025-06-01" }] })).toBeNull();
    expect(at({ races: [{ distance: "10k", seconds: 2700, date: "2027-06-01" }] })).toBeNull();
  });
  it("is more cautious for low mileage", () => expect(at({ weeklyKm: 20 })!.seconds).toBeGreaterThan(at({ weeklyKm: 70 })!.seconds + 480));
  it("widens the range as confidence falls", () => {
    const strong = at({ weeklyKm: 65, longestKm: 30, races: [{ distance: "marathon", seconds: 12600, date: "2026-10-20" }] })!;
    const weak = at({ weeklyKm: 20, longestKm: 10, races: [{ distance: "5k", seconds: 1500, date: "2026-12-01" }] })!;
    expect([strong.confidence, weak.confidence]).toEqual(["high", "low"]);
    expect((weak.high - weak.low) / weak.seconds).toBeGreaterThan((strong.high - strong.low) / strong.seconds);
    expect(strong.low).toBeLessThan(strong.seconds); expect(strong.high).toBeGreaterThan(strong.seconds);
  });
});

const day = (d: string, over: Partial<Checkin> = {}): Checkin => ({ checkin_date: d, sleep_duration: 7.5, sleep_quality: 4, energy_level: 4, soreness_level: 2, stress_level: 2, recovery_rating: 4, pain_reported: "none", ...over });
const tired = { sleep_duration: 5, sleep_quality: 2, energy_level: 1, soreness_level: 5, stress_level: 4, recovery_rating: 1 };

describe("readiness", () => {
  it("rises with better answers", () => { expect(readiness(day("2027-01-04"))!.band).toBe("good"); expect(readiness(day("2027-01-04", tired))!.band).toBe("low"); });
  it("stays silent with too few answers", () => expect(readiness({ checkin_date: "x", sleep_duration: null, sleep_quality: 3, energy_level: 3, soreness_level: null, stress_level: null, recovery_rating: null, pain_reported: "none" })).toBeNull());
});

const stored = (): StoredWorkout[] => generatePlan(runner()).workouts.map((w, n) => ({ ...w, id: `w${n}`, completion_status: "planned" }));
function history(today: string, status: (w: StoredWorkout, n: number) => StoredWorkout["completion_status"], effort: (w: StoredWorkout) => number = (w) => w.effort_max ?? 5) {
  const results: StoredResult[] = [];
  const workouts = stored().map((w, n) => {
    if (w.scheduled_date >= today || !RUN_TYPES.has(w.workout_type)) return w;
    const s = status(w, n);
    if (s !== "planned") results.push({ workout_id: w.id, completion_status: s, perceived_effort: effort(w), actual_distance: w.target_distance, pain_reported: "none" });
    return { ...w, completion_status: s };
  });
  return { workouts, results };
}
const T = "2027-02-23"; // a Tuesday
const run = (h: ReturnType<typeof history>, checkins: Checkin[] = []) => assess({ today: T, ...h, checkins, availableDays: runner().availableDays });

describe("assess", () => {
  it("leaves a runner who is on track alone", () => expect(run(history(T, () => "completed"), [day(T)]).level).toBe(1));
  it("does not raise intensity after one good day", () => expect(run(history(T, () => "completed"), [day(T, { energy_level: 5, recovery_rating: 5, soreness_level: 1, stress_level: 1, sleep_quality: 5 })]).level).toBe(1));
  it("stops training for urgent symptoms, ahead of any other rule", () => {
    const p = run(history(T, () => "skipped"), [day(T, { ...tired, pain_reported: "urgent" })]);
    expect(p).toMatchObject({ level: 5, rule: "urgent_symptoms", changes: [] });
  });
  it("recommends assessment for pain that alters stride", () => expect(run(history(T, () => "completed"), [day(T, { pain_reported: "altered_stride" })]).level).toBe(5));
  it("recommends recovery after repeated low readiness", () => expect(run(history(T, () => "completed"), [day(T, tired), day(addDays(T, -1), tired)])).toMatchObject({ level: 3, rule: "accumulated_fatigue" }));
  it("eases today only after a single bad night", () => {
    const h = history(T, () => "completed");
    const hard = h.workouts.find((w) => w.scheduled_date >= T && QUALITY_TYPES.has(w.workout_type))!;
    const p = assess({ today: hard.scheduled_date, ...h, checkins: [day(hard.scheduled_date, tired)], availableDays: runner().availableDays });
    expect(p).toMatchObject({ level: 2, rule: "low_today", changes: [{ type: "make_easy", workoutId: hard.id }] });
  });
  it("reduces load after a missed block and never adds distance", () => {
    const h = history(T, () => "skipped");
    const p = run(h);
    expect(p).toMatchObject({ level: 4, rule: "missed_block" });
    const updated = applyChanges(h.workouts, p.changes, T);
    const before = new Map(h.workouts.map((w) => [w.id, w.target_distance ?? 0]));
    expect(updated.every((w) => (w.target_distance ?? 0) <= before.get(w.id)!)).toBe(true);
    expect(checkChanges(h.workouts, p.changes, { today: T, availableDays: runner().availableDays }).issues).toEqual([]);
  });
  it("shortens key sessions that keep feeling too hard", () => expect(run(history(T, () => "completed", (w) => (QUALITY_TYPES.has(w.workout_type) ? 10 : 4)))).toMatchObject({ level: 2, rule: "sessions_too_hard" }));
  it("suggests a small pace change only after a month of evidence", () => {
    const later = "2027-04-06";
    const p = assess({ today: later, ...history(later, () => "completed", () => 3), checkins: [day(later), day(addDays(later, -2))], availableDays: runner().availableDays });
    expect(p.rule).toBe("improving");
    expect(p.changes.every((c) => c.type === "shift_pace" && c.factor === 0.99)).toBe(true);
  });
  it("offers to move a missed long run without adding distance", () => {
    const plan = generatePlan(runner({ longRunDay: 2 })).workouts.map((w, n): StoredWorkout => ({ ...w, id: `w${n}`, completion_status: "planned" }));
    const long = plan.find((w) => w.workout_type === "long" && w.week_number === 5)!;
    const today = addDays(long.scheduled_date, 1);
    const results: StoredResult[] = [];
    const workouts = plan.map((w) => {
      if (w.scheduled_date >= today || w.id === long.id || !RUN_TYPES.has(w.workout_type)) return w;
      results.push({ workout_id: w.id, completion_status: "completed", perceived_effort: 4, actual_distance: w.target_distance, pain_reported: "none" });
      return { ...w, completion_status: "completed" as const };
    });
    const p = assess({ today, workouts, results, checkins: [], availableDays: runner().availableDays });
    expect(p.rule).toBe("missed_long_run");
    const week = (ws: StoredWorkout[]) => ws.filter((w) => w.week_number === 5).reduce((a, w) => a + (w.target_distance ?? 0), 0);
    const { updated } = checkChanges(workouts, p.changes, { today, availableDays: runner().availableDays });
    const after = workouts.map((w) => updated.find((u) => u.id === w.id) ?? w);
    expect(week(after)).toBeLessThanOrEqual(week(workouts));
  });
});

describe("applyChanges", () => {
  const ws = stored(), long = ws.find((w) => w.workout_type === "long" && w.week_number === 6)!, race = ws.at(-1)!;
  it("swaps rather than stacking sessions", () => {
    const [a, b] = applyChanges(ws, [{ type: "move", workoutId: long.id, toDate: addDays(long.scheduled_date, -1) }], "2027-01-04");
    expect([a.scheduled_date, b.scheduled_date]).toEqual([addDays(long.scheduled_date, -1), long.scheduled_date]);
  });
  it("refuses unsafe edits", () => {
    expect(() => applyChanges(ws, [{ type: "scale", workoutId: long.id, factor: 1.3 }], "2027-01-04")).toThrow(/only be reduced/);
    expect(() => applyChanges(ws, [{ type: "rest", workoutId: race.id }], "2027-01-04")).toThrow(/Race day/);
    expect(() => applyChanges(ws, [{ type: "move", workoutId: long.id, toDate: "2027-01-05" }], "2027-02-01")).toThrow(/past/);
    expect(() => applyChanges(ws, [{ type: "rest", workoutId: "someone-elses" }], "2027-01-04")).toThrow(/no longer/);
  });
  it("blocks back-to-back hard days and unavailable days", () => {
    const wed = ws.find((w) => QUALITY_TYPES.has(w.workout_type) && w.week_number === 6)!;
    const next = checkChanges(ws, [{ type: "move", workoutId: wed.id, toDate: addDays(long.scheduled_date, -1) }], { today: "2027-01-04", availableDays: runner().availableDays });
    expect(next.issues.join()).toMatch(/consecutive/);
    const friday = checkChanges(ws, [{ type: "move", workoutId: wed.id, toDate: addDays(long.scheduled_date, -2) }], { today: "2027-01-04", availableDays: runner().availableDays });
    expect(friday.issues.join()).toMatch(/unavailable/);
  });
  it("keeps instructions in step with a shortened distance", () => {
    const easy = ws.find((w) => w.workout_type === "easy" && w.week_number === 6)!;
    const [e] = applyChanges(ws, [{ type: "scale", workoutId: easy.id, factor: 0.8 }], "2027-01-04");
    expect(e.main_set).toContain(`Run ${e.target_distance} km`);
  });
});

describe("pacing", () => {
  it.each(["even", "negative", "conservative_start"] as const)("%s splits end exactly on the finish time", (s) => {
    const rows = splits(14400, s);
    expect(rows.at(-1)).toMatchObject({ km: 42.195, elapsed: 14400 });
    expect(rows.every((r, n) => n === 0 || r.elapsed > rows[n - 1].elapsed)).toBe(true);
  });
  it("runs the second half quicker on a negative split", () => { const r = splits(14400, "negative").find((x) => x.km === 21.0975)!; expect(r.elapsed).toBeGreaterThan(7200); });
  it("spaces fuelling and leaves carbs blank when unknown", () => {
    const f = fuelSchedule(14400, 30, null);
    expect(f.items.map((i) => i.minute)).toEqual([30, 60, 90, 120, 150, 180, 210]);
    expect(f.carbsPerHour).toBeNull();
  });
});

describe("stats", () => {
  const act = (date: string, km: number | null, o: Partial<Activity> = {}): Activity => ({ id: date, date, km, seconds: km ? km * 360 : null, hr: null, rpe: null, type: "easy", title: "", source: "manual", ...o });
  it("groups by Monday week and leaves missing data empty", () => {
    const w = byWeek([act("2027-01-04", 10), act("2027-01-10", 5.5), act("2027-01-11", 8, { rpe: 5 })], "2027-01-04", "2027-01-24");
    expect(w.map((b) => b.km)).toEqual([15.5, 8, 0]);
    expect(w[0]).toMatchObject({ load: null, hr: null, pace: 360 });
    expect(w[1].load).toBe(240); expect(w[2].pace).toBeNull();
  });
  it("does not count strength work as distance", () => expect(byWeek([act("2027-01-04", 10, { type: "cross_training" })], "2027-01-04", "2027-01-10")[0].km).toBe(0));
  it("needs three logged weeks for a training base", () => {
    expect(recentBase([act("2027-01-20", 30)], "2027-01-24").weeklyKm).toBeNull();
    expect(recentBase([act("2027-01-03", 20), act("2027-01-12", 30), act("2027-01-20", 30)], "2027-01-24")).toEqual({ weeklyKm: 20, longestKm: 30 });
  });
  it("summarises a week from real results", () => {
    const ws = stored(), planned = ws.filter((w) => w.week_number === 1).reduce((a, w) => a + (w.target_distance ?? 0), 0);
    expect(weekSummary(ws, [act("2027-01-05", 10)], "2027-01-06")).toMatchObject({ planned, done: 10, remaining: planned - 10 });
  });
  it("shows no score without data, and a score once there is enough", () => {
    const empty = marathonIqScore({ today: "2027-01-04", workouts: stored(), activities: [], checkins: [], races: [], predictions: null, longRunTargetKm: 30 });
    expect(empty.overall).toBeNull();
    const h = history(T, () => "completed");
    const activities = h.workouts.filter((w) => w.completion_status === "completed").map((w) => act(w.scheduled_date, w.target_distance, { id: w.id, workoutId: w.id }));
    const full = marathonIqScore({ today: T, workouts: h.workouts, activities, checkins: [day(T)], races: [], predictions: null, longRunTargetKm: 30 });
    expect(full.overall).toBeGreaterThan(80);
    expect(full.categories.find((c) => c.key === "performance")!.score).toBeNull();
  });
});
