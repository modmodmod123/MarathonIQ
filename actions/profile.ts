"use server";
import { revalidatePath } from "next/cache";
import { fail, GENERIC, invalid, ok, type ActionResult } from "@/lib/action";
import { requireOnboarded, requireRunner } from "@/lib/auth";
import { loadRunnerData, must, saveStep, toForm } from "@/lib/services/profile";
import { createPlan, flagPlanReview, loadPlan } from "@/lib/services/training";
import { allowed, logError, track } from "@/lib/telemetry";
import { PlanError } from "@/lib/training/types";
import { STEPS, safetySchema, stepSchemas, type StepName, type StepOutput } from "@/lib/validation/profile";

const REVIEW: Partial<Record<StepName, string>> = {
  background: "You updated your running background or race results.", metrics: "You updated your fitness metrics.", recovery: "You updated your recovery or injury information.",
  availability: "You changed the days or time you can train.", goal: "You changed your marathon goal.",
};

export async function saveProfileStep(step: StepName, input: unknown): Promise<ActionResult<{ needsReview: boolean }>> {
  const runner = await requireRunner();
  if (!STEPS.some((s) => s.name === step)) return fail(GENERIC);
  const goal = step === "goal" ? await must(runner.db.from("marathon_goals").select("race_date").eq("user_id", runner.user.id).eq("is_active", true).maybeSingle()) : null;
  const p = stepSchemas[step]({ units: runner.units, today: runner.today, raceDate: goal?.race_date }).safeParse(input);
  if (!p.success) return invalid(p.error);
  try {
    await saveStep(runner, step, p.data);
    let needsReview = false;
    if (!runner.profile.onboarding_completed) {
      if (step === "goal" && !goal) await track(runner.user.id, "onboarding_started");
    } else if (REVIEW[step] && (await loadPlan(runner))) {
      await flagPlanReview(runner.user.id, REVIEW[step]);
      needsReview = true;
    }
    revalidatePath("/app", "layout");
    return ok(runner.profile.onboarding_completed ? "Saved." : undefined, { needsReview });
  } catch (e) {
    await logError(`save_step:${step}`, e);
    return fail(GENERIC);
  }
}
/** The last setup screen: saves the safety answers, then builds the plan. */
export async function finishSetup(input: unknown): Promise<ActionResult<{ first: boolean }>> {
  const runner = await requireRunner(), ctx = { units: runner.units, today: runner.today };
  const p = safetySchema(ctx).safeParse(input);
  if (!p.success) return invalid(p.error);
  const { date_of_birth, health_consent, current_limitation, has_injury_history } = p.data;
  try {
    await saveStep(runner, "personal", { first_name: runner.profile.first_name, date_of_birth, health_consent });
    // Answers given in an earlier visit, such as sleep, are kept.
    const saved = stepSchemas.recovery().safeParse({ ...toForm(await loadRunnerData(runner), runner.units).recovery, current_limitation: health_consent ? current_limitation : "none", has_injury_history });
    if (!saved.success) return fail(GENERIC);
    await saveStep(runner, "recovery", saved.data as StepOutput<"recovery">);
  } catch (e) {
    await logError("finish_setup", e);
    return fail(GENERIC);
  }
  return generateMyPlan();
}

/** Builds the plan at the end of setup, and for "Update my plan" later on. */
export async function generateMyPlan(): Promise<ActionResult<{ first: boolean }>> {
  const runner = await requireRunner();
  if (!(await allowed(`plan:${runner.user.id}`, 12, 3600))) return fail("You have rebuilt your plan several times this hour. Please wait a little.");
  try {
    const data = await loadRunnerData(runner);
    const missing = [!data.profile.date_of_birth && "about you", !data.background?.experience_level && "your running", !data.availability && "your week", !data.goal && "your marathon"].filter(Boolean);
    if (missing.length) return fail(`Please complete these sections first: ${missing.join(", ")}.`);
    await createPlan(runner);
    const first = !runner.profile.onboarding_completed;
    if (first) {
      await must(runner.db.from("profiles").update({ onboarding_completed: true }).eq("user_id", runner.user.id));
      await track(runner.user.id, "onboarding_completed");
    }
    revalidatePath("/app", "layout");
    return ok(first ? undefined : "Your plan has been updated.", { first });
  } catch (e) {
    if (e instanceof PlanError) return fail(e.message, { section: e.code });
    await logError("generate_plan", e);
    return fail(GENERIC);
  }
}
/** Keep the current plan after a profile change. */
export async function keepPlan(): Promise<ActionResult> {
  const { user } = await requireOnboarded();
  const { admin } = await import("@/lib/supabase/admin");
  await must(admin().from("training_plans").update({ needs_review: false, review_reason: null }).eq("user_id", user.id).in("status", ["active", "paused"]));
  revalidatePath("/app", "layout");
  return ok("Keeping your current plan.");
}
