import { Activity, Bike, Dumbbell, Flag, Footprints, Gauge, Mountain, MoonStar, Route, StretchHorizontal, Timer, TrendingUp, type LucideIcon } from "lucide-react";
import { CircleCheck, CircleDashed, CircleDot, CircleSlash } from "lucide-react";
import { cn } from "@/lib/cn";
import type { CompletionStatus, WorkoutType } from "@/lib/training/types";

export const KIND: Record<WorkoutType, { label: string; short: string; icon: LucideIcon; color: string; bar: string }> = {
  easy: { label: "Easy run", short: "Easy", icon: Footprints, color: "text-cat-easy", bar: "bg-cat-easy" },
  recovery: { label: "Recovery run", short: "Recovery", icon: Footprints, color: "text-cat-easy", bar: "bg-cat-easy" },
  long: { label: "Long run", short: "Long", icon: Route, color: "text-cat-long", bar: "bg-cat-long" },
  marathon_pace: { label: "Marathon pace", short: "Mar. pace", icon: Gauge, color: "text-cat-steady", bar: "bg-cat-steady" },
  progression: { label: "Progression run", short: "Progression", icon: TrendingUp, color: "text-cat-steady", bar: "bg-cat-steady" },
  tempo: { label: "Tempo run", short: "Tempo", icon: Activity, color: "text-cat-hard", bar: "bg-cat-hard" },
  threshold: { label: "Threshold intervals", short: "Threshold", icon: Timer, color: "text-cat-hard", bar: "bg-cat-hard" },
  intervals: { label: "Intervals", short: "Intervals", icon: Timer, color: "text-cat-hard", bar: "bg-cat-hard" },
  hills: { label: "Hill session", short: "Hills", icon: Mountain, color: "text-cat-hard", bar: "bg-cat-hard" },
  strength: { label: "Strength training", short: "Strength", icon: Dumbbell, color: "text-cat-support", bar: "bg-cat-support" },
  mobility: { label: "Mobility session", short: "Mobility", icon: StretchHorizontal, color: "text-cat-support", bar: "bg-cat-support" },
  cross_training: { label: "Cross-training", short: "Cross-train", icon: Bike, color: "text-cat-support", bar: "bg-cat-support" },
  rest: { label: "Rest day", short: "Rest", icon: MoonStar, color: "text-soft", bar: "bg-line" },
  race: { label: "Race day", short: "Race", icon: Flag, color: "text-brand", bar: "bg-brand" },
};
export function KindIcon({ type, className }: { type: WorkoutType; className?: string }) {
  const { icon: Icon, color } = KIND[type];
  return <Icon className={cn("size-5 shrink-0", color, className)} aria-hidden />;
}
export type DisplayStatus = CompletionStatus | "missed";
export const statusOf = (w: { completion_status: CompletionStatus; scheduled_date: string; workout_type: WorkoutType }, today: string): DisplayStatus =>
  w.completion_status === "planned" && w.scheduled_date < today && w.workout_type !== "rest" ? "missed" : w.completion_status;
const STATUS: Record<DisplayStatus, { label: string; icon: LucideIcon; color: string }> = {
  planned: { label: "Planned", icon: CircleDashed, color: "text-soft" }, completed: { label: "Completed", icon: CircleCheck, color: "text-success" },
  partial: { label: "Partly done", icon: CircleDot, color: "text-warning" }, skipped: { label: "Skipped", icon: CircleSlash, color: "text-soft" }, missed: { label: "Not logged", icon: CircleSlash, color: "text-soft" },
};
export function Status({ status, iconOnly, className }: { status: DisplayStatus; iconOnly?: boolean; className?: string }) {
  const { label, icon: Icon, color } = STATUS[status];
  return <span className={cn("inline-flex items-center gap-1.5 text-sm whitespace-nowrap", color, className)}><Icon className="size-4 shrink-0" aria-hidden />{iconOnly ? <span className="sr-only">{label}</span> : label}</span>;
}
export const PHASE = {
  base: { label: "Base building", note: "Regular easy running and gradually longer weeks." }, aerobic: { label: "Aerobic development", note: "More endurance, with controlled faster work." },
  specific: { label: "Marathon-specific", note: "Practising marathon effort on tired legs." }, peak: { label: "Peak training", note: "Your biggest weeks and longest runs." },
  taper: { label: "Taper", note: "Less volume so you arrive fresh." }, race: { label: "Race week", note: "Short, easy runs, then race day." },
} as const;
