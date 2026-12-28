"use server";
import { revalidatePath } from "next/cache";
import { fail, GENERIC, ok, type ActionResult } from "@/lib/action";
import { requireOnboarded, requireRunner } from "@/lib/auth";
import { searchPlaces } from "@/lib/race/places";
import { must } from "@/lib/services/profile";
import { flagPlanReview } from "@/lib/services/training";
import { logError } from "@/lib/telemetry";
import { terrainOf } from "@/lib/training/course";
import { courseSchema } from "@/lib/validation/training";

export async function findPlaces(query: string): Promise<{ id: number; label: string; hint: string }[]> {
  await requireRunner();
  return typeof query === "string" ? searchPlaces(query) : [];
}
/** Saves the heights read from a course file, or removes them. The climb in the file also sets how hilly the course is. */
export async function saveCourse(input: unknown): Promise<ActionResult> {
  const { db, user, limits, today } = await requireOnboarded(), p = courseSchema.safeParse(input);
  if (!limits.race_day_centre) return fail("Course files are part of Premium.");
  if (!p.success) return fail("We could not read that course. Please try another file.");
  try {
    const goal = await must(db.from("marathon_goals").select("id, race_date, course_terrain").eq("user_id", user.id).eq("is_active", true).maybeSingle());
    if (!goal || goal.race_date < today) return fail("Set your next marathon first.");
    const terrain = p.data ? terrainOf(p.data) : goal.course_terrain;
    await must(db.from("marathon_goals").update({ course_profile: p.data, course_terrain: terrain }).eq("id", goal.id).eq("user_id", user.id));
    if (terrain !== goal.course_terrain) await flagPlanReview(user.id, "You added your race's course.");
    revalidatePath("/app", "layout");
    return ok(p.data ? "Course saved. Your splits now follow the hills." : "Course removed.");
  } catch (e) {
    await logError("save_course", e);
    return fail(GENERIC);
  }
}
