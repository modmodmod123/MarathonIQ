import { z } from "zod";
import { COURSE_POINTS } from "@/lib/training/course";
import { isDate } from "@/lib/training/dates";
import type { Units } from "@/lib/units";
import * as f from "./fields";

export const PAIN = ["none", "niggle", "altered_stride", "urgent"] as const;
export const PAIN_LABEL: Record<(typeof PAIN)[number], { label: string; hint?: string }> = {
  none: { label: "No pain" }, niggle: { label: "A mild niggle", hint: "Noticeable, but I run normally" },
  altered_stride: { label: "Pain that changes how I run", hint: "Limping, or getting worse as I go" }, urgent: { label: "Chest pain, fainting or unusual breathlessness", hint: "Needs prompt medical attention" },
};
export const resultSchema = (units: Units) => z.object({
  workoutId: z.uuid(), completion_status: z.enum(["completed", "partial", "skipped"]),
  distance: f.distance("distance", 0, 250, units), duration: f.clock("time", 60, 86400, "52:30"),
  heart_rate: f.num("average heart rate", 40, 230, "bpm", undefined, true), perceived_effort: z.number().int().min(1, "Choose an effort from 1 to 10.").max(10, "Choose an effort from 1 to 10.").nullable(),
  pain_reported: z.enum(PAIN), notes: f.optionalText(1000), needsDistance: z.boolean(),
}).superRefine((v, ctx) => {
  if (v.completion_status === "skipped") return;
  if (v.needsDistance && !v.distance) ctx.addIssue({ code: "custom", path: ["distance"], message: "Enter the distance you ran." });
  if (!v.duration) ctx.addIssue({ code: "custom", path: ["duration"], message: "Enter how long it took." });
  if (v.distance && v.duration && (v.duration / v.distance < 140 || v.duration / v.distance > 1800)) ctx.addIssue({ code: "custom", path: ["duration"], message: "Distance and time do not match. Please check both." });
});
const five = z.number().int().min(1).max(5).nullable();
export const checkinSchema = z.object({
  sleep_duration: f.num("sleep", 0, 16, "hours"), sleep_quality: five, energy_level: five, soreness_level: five, stress_level: five, recovery_rating: five, pain_reported: z.enum(PAIN), notes: f.optionalText(1000),
}).refine((v) => v.pain_reported !== "none" || v.notes || [v.sleep_duration, v.sleep_quality, v.energy_level, v.soreness_level, v.stress_level, v.recovery_rating].some((x) => x != null), { path: ["notes"], message: "Answer at least one question to save a check-in." });
export const runSchema = (units: Units, today: string) => z.object({
  activity_type: z.enum(["run", "race", "cross_training"]), activity_date: f.date().refine((d) => d <= today, "This date is in the future."),
  distance: f.distance("distance", 0, 250, units), duration: f.required(f.clock("time", 60, 86400, "52:30"), "Enter how long it took."),
  heart_rate: f.num("average heart rate", 40, 230, "bpm", undefined, true), notes: f.optionalText(1000),
}).superRefine((v, ctx) => {
  if (v.activity_type !== "cross_training" && !v.distance) ctx.addIssue({ code: "custom", path: ["distance"], message: "Enter the distance." });
  if (v.activity_type !== "cross_training" && v.distance && (v.duration / v.distance < 140 || v.duration / v.distance > 1800)) ctx.addIssue({ code: "custom", path: ["duration"], message: "Distance and time do not match. Please check both." });
});
export const raceResultSchema = (today: string) => z.object({ distance_type: z.enum(["5k", "10k", "half", "marathon"], { error: "Choose a distance." }), time: f.required(f.clock("the finish time", 600, 43200, "1:58:30"), "Enter your finish time."), race_date: f.date().refine((d) => d <= today, "This date is in the future."), race_name: f.optionalText(120) });
export const changeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("move"), workoutId: z.uuid(), toDate: z.string().refine(isDate) }), z.object({ type: z.literal("make_easy"), workoutId: z.uuid() }),
  z.object({ type: z.literal("rest"), workoutId: z.uuid() }), z.object({ type: z.literal("scale"), workoutId: z.uuid(), factor: z.number().min(0.4).max(1) }),
]);
const checklist = z.array(z.object({ id: z.string().max(40), label: z.string().trim().min(1).max(120), done: z.boolean() })).max(60);
export const raceDaySchema = z.object({
  pacing_strategy: z.enum(["even", "negative", "conservative_start"]), planned_finish: f.clock("your planned time", 7200, 32400, "3:45:00"),
  fuel_products: f.optionalText(1000), fuel_strategy: f.optionalText(2000), fuel_interval_minutes: f.num("interval", 10, 90, "minutes", undefined, true), carbs_per_serving: f.num("carbohydrate", 5, 100, "g", undefined, true),
  hydration_notes: f.optionalText(1000), travel_notes: f.optionalText(2000), race_notes: f.optionalText(2000), kit_checklist: checklist, prep_checklist: checklist,
});
/** A course file, already reduced to heights in the runner's browser. */
export const courseSchema = z.object({ heights: z.array(z.number().int().min(-450).max(6000)).length(COURSE_POINTS), up: z.number().int().min(0).max(6000), down: z.number().int().min(0).max(6000) }).nullable();
