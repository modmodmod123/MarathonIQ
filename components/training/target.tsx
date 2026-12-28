import { cn } from "@/lib/cn";
import type { PlannedWorkout } from "@/lib/training/types";
import { formatPaceRange, type Units } from "@/lib/units";

type W = Pick<PlannedWorkout, "target_pace_min" | "target_pace_max" | "effort_min" | "effort_max" | "hr_min" | "hr_max" | "workout_type">;
/** Pace when there is evidence for it, otherwise effort. Always marked as an estimate. */
export function TargetLine({ w, units, className }: { w: W; units: Units; className?: string }) {
  const pace = formatPaceRange(w.target_pace_min, w.target_pace_max, units), effort = w.effort_min ? `Effort ${w.effort_min}${w.effort_max && w.effort_max !== w.effort_min ? ` to ${w.effort_max}` : ""} out of 10` : null;
  if (!pace && !effort) return null;
  return <p className={cn("num text-[15px]", className)}>{[pace && `${pace} estimated`, effort, w.hr_min && `${w.hr_min}–${w.hr_max} bpm`].filter(Boolean).join("  ·  ")}</p>;
}
