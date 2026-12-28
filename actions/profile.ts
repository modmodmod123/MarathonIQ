"use server";
import { revalidatePath } from "next/cache";
import { fail, GENERIC, invalid, ok, type ActionResult } from "@/lib/action";
import { requireOnboarded, requireRunner } from "@/lib/auth";
import { loadRunnerData, must, saveStep } from "@/lib/services/profile";
import { createPlan, flagPlanReview, loadPlan } from "@/lib/services/training";
import { allowed, logError, track } from "@/lib/telemetry";
import { PlanError } from "@/lib/training/types";
import { LAST_STEP, STEPS, stepSchemas, type StepName } from "@/lib/validation/profile";

const REVIEW: Partial<Record<StepName, string>> = {
  background: "You updated your running background or race results.", metrics: "You updated your fitness metrics.", recovery: "You updated your recovery or injury information.",
  availability: "You changed the days or time you can train.", goal: "You changed your marathon goal.",
};

export async function saveProfileStep(step: StepName, input: unknown): Promise<ActionResult<{ next: number; needsReview: boolean }>> {
  const runner = await requireRunner();
  const def = STEPS.find((s) => s.name === step);
  if (!def) return fail(GENERIC);
  const goal = step === "goal" ? await must(runner.db.from("marathon_goals").select("race_date").eq("user_id", runner.user.id).eq("is_active", true).maybeSingle()) : null;
  const p = stepSchemas[step]({ units: runner.units, today: runner.today, raceDate: goal?.race_date }).safeParse(input);
  if (!p.success) return invalid(p.error);
  try {
    await saveStep(runner, step, p.data);
    const next = def.n + 1;
    let needsReview = false;
    if (!runner.profile.onboarding_completed) {
      if (runner.profile.onboarding_step === 2 && def.n === 2) await track(runner.user.id, "onboarding_started");
      if (next > runner.profile.onboarding_step) await must(runner.db.from("profiles").update({ onboarding_step: next }).eq("user_id", runner.user.id));
    } else if (REVIEW[step] && (await loadPlan(runner))) {
      await flagPlanReview(runner.user.id, REVIEW[step]);
      needsReview = true;
    }
    revalidatePath("/app", "layout");
    return ok(runner.profile.onboarding_completed ? "Saved." : undefined, { next, needsReview });
  } catch (e) {
    await logError(`save_step:${step}`, e);
    return fail(GENERIC);
  }
}
export async function setOnboardingStep(step: number): Promise<ActionResult> {
  const { db, user, profile } = await requireRunner();
  if (!Number.isInteger(step) || step < 2 || step > LAST_STEP) return fail(GENERIC);
  if (step > profile.onboarding_step) await must(db.from("profiles").update({ onboarding_step: step }).eq("user_id", user.id));
  return ok();
}

/** Final onboarding step, and "Update my plan" later on. */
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
      await must(runner.db.from("profiles").update({ onboarding_completed: true, onboarding_step: LAST_STEP }).eq("user_id", runner.user.id));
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
