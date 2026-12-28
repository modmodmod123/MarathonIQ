import { afterAll, describe, expect, it } from "vitest";
import { buildContext } from "@/lib/coach/service";
import { loadRunnerData, must, saveStep, toForm } from "@/lib/services/profile";
import { createPlan, loadPlan, loadWorkouts } from "@/lib/services/training";
import { stepSchemas } from "@/lib/validation/profile";
import { addDays } from "@/lib/training/dates";
import { cleanUp, onboarded, TODAY } from "./helpers";

afterAll(cleanUp);
describe("a goal with a known place", () => {
  it("shapes the plan and the coach's summary, survives editing, and drops a course that no longer applies", async () => {
    const c = await onboarded("premium"), load = async () => loadRunnerData(c), save = async (over: object) => {
      const form = { ...toForm(await load(), "metric").goal, ...over };
      await saveStep(c, "goal", stepSchemas.goal({ units: "metric", today: TODAY }).parse(form));
      return (await load()).goal!;
    };
    let goal = await save({ race_name: "Mexico City Marathon", race_key: "mexico-city", race_place_id: 3530597, race_location: "Mexico City, Mexico", course_terrain: "hilly", race_start_time: "05:30" });
    expect(goal).toMatchObject({ race_key: "mexico-city", race_place_id: 3530597, course_terrain: "hilly", race_start_time: "05:30" });
    await createPlan(c);
    const plan = (await loadPlan(c))!; expect(plan.assessment.raceFocus!.join(" ")).toMatch(/altitude|2233 m/);
    expect((await loadWorkouts(c, TODAY, addDays(TODAY, 200))).some((w) => w.title === "Long run: race rehearsal")).toBe(true);
    expect((await buildContext(c)).text).toMatch(/About the race \(averages and estimates, not a forecast\).*Altitude: 2,233 m/);
    const course = { heights: Array(44).fill(2240), up: 90, down: 90 };
    await must(c.db.from("marathon_goals").update({ course_profile: course }).eq("id", goal.id));
    goal = await save({ intensity_preference: "conservative" }); expect(goal.course_profile).toEqual(course);
    goal = await save({ race_name: "Another Marathon", race_key: "no-such-race", race_place_id: 999_999_999 }); expect(goal).toMatchObject({ course_profile: null, race_key: null, race_place_id: null });
  });
  it("refuses values that are not a course, a place or a time", async () => {
    const c = await onboarded(), bad = async (row: object) => (await c.db.from("marathon_goals").update(row as never).eq("user_id", c.user.id)).error?.code;
    expect(await bad({ course_profile: { heights: [1, 2] } })).toBe("23514"); expect(await bad({ race_start_time: "25:00" })).toBe("23514"); expect(await bad({ course_terrain: "steep" })).toBe("23514");
  });
});
