import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eraseHealthData, must } from "@/lib/services/profile";
import { applyProposal, createPlan, dryRun, loadPending, loadPlan, loadWorkouts, moveOptions, reassess, storeProposal, type Ctx } from "@/lib/services/training";
import { storeImported } from "@/lib/integrations/service";
import { admin } from "@/lib/supabase/admin";
import { addDays } from "@/lib/training/dates";
import { RUN_TYPES } from "@/lib/training/types";
import { cleanUp, onboarded, TODAY } from "./helpers";

let c: Ctx;
beforeAll(async () => { c = await onboarded("premium"); await createPlan(c); });
afterAll(cleanUp);
const upcoming = () => loadWorkouts(c, TODAY, addDays(TODAY, 200));

describe("saving a plan", () => {
  it("stores one session a day up to the race", async () => {
    const w = await upcoming(), dates = w.map((x) => x.scheduled_date);
    expect(new Set(dates).size).toBe(dates.length); expect(w.at(-1)!.workout_type).toBe("race"); expect(w.at(-1)!.scheduled_date).toBe(addDays(TODAY, 112));
  });
  it("keeps logged training and week numbers when it is rebuilt", async () => {
    const plan = (await loadPlan(c))!, run = (await upcoming()).find((w) => RUN_TYPES.has(w.workout_type))!;
    // Move the session to today, so that it can be logged.
    await must(admin().from("workouts").delete().eq("user_id", c.user.id).eq("scheduled_date", TODAY).neq("id", run.id)); await must(admin().from("workouts").update({ scheduled_date: TODAY }).eq("id", run.id));
    await must(c.db.from("workout_results").insert({ user_id: c.user.id, workout_id: run.id, completion_status: "completed", actual_distance: 8, actual_duration_seconds: 2760, perceived_effort: 4, average_heart_rate: 141 }));
    const id = await createPlan(c), next = (await loadPlan(c))!;
    expect(next.id).toBe(id); expect(next.plan_version).toBe(plan.plan_version + 1);
    const today = (await loadWorkouts(c, TODAY, TODAY));
    expect(today).toHaveLength(1); expect(today[0].id).toBe(run.id); expect(today[0].completion_status).toBe("completed");
    expect((await must(c.db.from("training_plans").select("id").in("status", ["active", "paused"]))).length).toBe(1);
  });
});
describe("adjustments", () => {
  const proposal = (changes: object[]) => ({ level: 2 as const, rule: "test", title: "Test", reason: "Test", changes: changes as never });
  it("changes nothing until accepted, then only once", async () => {
    const plan = (await loadPlan(c))!, w = (await upcoming()).find((x) => x.scheduled_date > TODAY && x.workout_type === "easy")!;
    const id = await storeProposal(c, plan.id, "engine", proposal([{ type: "scale", workoutId: w.id, factor: 0.8 }]));
    const read = async () => (await must(c.db.from("workouts").select("target_distance, adjusted").eq("id", w.id).single()));
    expect((await read()).target_distance).toBe(w.target_distance);
    expect(await applyProposal(c, id)).toBeNull();
    const after = await read(); expect(after.adjusted).toBe(true); expect(after.target_distance).toBeCloseTo(w.target_distance! * 0.8, 0);
    expect(await applyProposal(c, id)).toMatch(/already/);
  });
  it("refuses an unsafe move and an injured tamper", async () => {
    const plan = (await loadPlan(c))!, w = (await upcoming()).filter((x) => x.scheduled_date > TODAY), race = w.find((x) => x.workout_type === "race")!;
    const id = await storeProposal(c, plan.id, "coach", proposal([{ type: "move", workoutId: race.id, toDate: addDays(TODAY, 3) }]));
    expect(await applyProposal(c, id)).toMatch(/can't be applied/);
    expect((await dryRun(c, [{ type: "scale", workoutId: "00000000-0000-4000-8000-000000000000", factor: 0.5 }])).issues.length).toBeGreaterThan(0);
  });
  it("cannot be applied by someone else", async () => {
    const other = await onboarded(), plan = (await loadPlan(c))!, w = (await upcoming()).find((x) => x.scheduled_date > TODAY && x.workout_type === "easy")!;
    const id = await storeProposal(c, plan.id, "engine", proposal([{ type: "rest", workoutId: w.id }]));
    expect(await applyProposal(other, id)).toMatch(/already/);
  });
  it("only offers days that pass the training rules", async () => {
    const w = (await upcoming()).find((x) => x.scheduled_date > TODAY && x.workout_type === "easy")!;
    for (const o of await moveOptions(c, w.id)) expect((await dryRun(c, [{ type: "move", workoutId: w.id, toDate: o.date }])).issues).toEqual([]);
  });
  it("gives safety advice on Free, and nothing else", async () => {
    const free = await onboarded(); await createPlan(free);
    const poor = { sleep_duration: 4, sleep_quality: 1, energy_level: 1, soreness_level: 5, stress_level: 5, recovery_rating: 1 };
    await must(free.db.from("daily_checkins").insert([0, 1, 2, 3].map((n) => ({ user_id: free.user.id, checkin_date: addDays(TODAY, -n), ...poor }))));
    await reassess(free); expect(await loadPending(free)).toEqual([]);
    await must(free.db.from("daily_checkins").update({ pain_reported: "urgent" }).eq("user_id", free.user.id).eq("checkin_date", TODAY));
    await reassess(free); await reassess(free);
    const pending = await loadPending(free); expect(pending).toHaveLength(1); expect(pending[0].level).toBe(5);
  });
});
describe("imports and consent", () => {
  it("imports the same run once", async () => {
    const run = { activities: [{ external_id: "x1", date: addDays(TODAY, -2), startedAt: null, km: 10, seconds: 3300, hr: 150, device: null }], metrics: [] };
    await storeImported(c.user.id, "file_import", run); await storeImported(c.user.id, "file_import", run);
    expect((await must(c.db.from("running_history").select("id").eq("external_id", "x1"))).length).toBe(1);
  });
  it("erases health information when consent is withdrawn, and keeps the training", async () => {
    await must(c.db.from("daily_checkins").insert({ user_id: c.user.id, checkin_date: TODAY, sleep_duration: 7 }));
    await eraseHealthData(c);
    expect(await must(c.db.from("daily_checkins").select("id"))).toEqual([]);
    expect((await must(c.db.from("runner_metrics").select("metric_type"))).map((m) => m.metric_type).sort()).toEqual(["longest_run", "typical_pace", "weekly_distance"]);
    expect((await must(c.db.from("profiles").select("weight, height").single()))).toEqual({ weight: null, height: null });
    expect((await must(c.db.from("runner_background").select("injury_history").single())).injury_history).toBeNull();
    const r = await must(c.db.from("workout_results").select("actual_distance, average_heart_rate")); expect(r).toEqual([{ actual_distance: 8, average_heart_rate: null }]);
  });
  it("removes every trace when an account is deleted", async () => {
    const x = await onboarded(); await createPlan(x);
    const { error } = await admin().auth.admin.deleteUser(x.user.id); expect(error).toBeNull();
    for (const t of ["profiles", "workouts", "training_plans", "runner_metrics", "marathon_goals", "user_consents", "subscriptions", "analytics_events"] as const) expect((await must(admin().from(t).select("user_id").eq("user_id", x.user.id))).length, t).toBe(0);
  });
});
