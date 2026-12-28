import { KIND, KindIcon } from "@/components/training/kind";
import { PlanShape, type ShapeWeek } from "@/components/training/plan-shape";
import { cn } from "@/lib/cn";
import type { PlannedWorkout } from "@/lib/training/types";
import { DAY_NAMES, weekday } from "@/lib/training/dates";
import { RUN_TYPES } from "@/lib/training/types";
import { formatDistance } from "@/lib/units";

/** The product, shown with an example runner. The plan is real engine output; the progress is illustrative and labelled so. */
export function DashboardPreview({ weeks, sessions, current, wide }: { weeks: ShapeWeek[]; sessions: PlannedWorkout[]; current: number; wide?: boolean }) {
  const planned = sessions.filter((w) => RUN_TYPES.has(w.workout_type)).reduce((a, w) => a + (w.target_distance ?? 0), 0), long = sessions.find((w) => w.workout_type === "long"), done = sessions.filter((w) => RUN_TYPES.has(w.workout_type) && w !== long).reduce((a, w) => a + (w.target_distance ?? 0), 0);
  const shape = weeks.map((w) => ({ ...w, state: w.week < current ? "past" as const : w.week === current ? "current" as const : "future" as const })), left = (weeks.length - current) * 7;
  return (
    <figure className="min-w-0">
      <div className="overflow-hidden rounded-lg border bg-surface">
        <div className={cn("grid gap-px bg-line", wide ? "sm:grid-cols-2 lg:grid-cols-4" : "grid-cols-2")}>
          <div className={cn("bg-card p-4 sm:p-5", wide ? "sm:col-span-2" : "col-span-2")}><div className="flex items-baseline justify-between gap-4"><p className="text-sm text-soft">Weekly mileage</p><p className="num text-sm text-soft">Week {current} of {weeks.length}</p></div>
            <p className="num mt-1 text-3xl font-bold tracking-tight">{formatDistance(done, "metric")} <span className="text-base font-normal tracking-normal text-soft">of {formatDistance(planned, "metric")}</span></p><div className="mt-3 h-2 overflow-hidden rounded-full bg-elevated"><div className="h-full rounded-full bg-lime" style={{ width: `${(done / planned) * 100}%` }} /></div>
            <ol className="mt-4 grid grid-cols-7 gap-1 text-center">{sessions.map((w) => <li key={w.scheduled_date} className="rounded-sm bg-surface px-0.5 py-2" title={KIND[w.workout_type].label}><span className="block text-xs text-soft">{DAY_NAMES[weekday(w.scheduled_date)][0]}</span><KindIcon type={w.workout_type} className="mx-auto mt-1.5 size-4" /><span className="sr-only">{KIND[w.workout_type].label}</span></li>)}</ol></div>
          <div className="bg-card p-4 sm:p-5"><p className="text-sm text-soft">Upcoming long run</p><p className="num mt-1 text-2xl font-bold tracking-tight">{formatDistance(long?.target_distance, "metric")}</p><p className="text-sm text-soft">Sunday, easy effort</p></div>
          <div className="bg-card p-4 sm:p-5"><p className="text-sm text-soft">Recovery status</p><p className="mt-1 text-2xl font-bold tracking-tight">Good</p><p className="text-sm text-soft">From today&apos;s check-in</p></div>
          <div className="bg-card p-4 sm:p-5"><p className="text-sm text-soft">Target marathon</p><p className="num mt-1 text-2xl font-bold tracking-tight text-lime">{left} days</p><p className="text-sm text-soft">Spring marathon</p></div>
          <div className="bg-card p-4 sm:p-5"><p className="text-sm text-soft">Marathon IQ Score</p><p className="num mt-1 text-2xl font-bold tracking-tight">78</p><p className="text-sm text-soft">Progress, not a medical score</p></div>
          <div className={cn("bg-card p-4 sm:p-5", wide ? "sm:col-span-2" : "col-span-2")}><p className="mb-3 text-sm text-soft">Training progress</p><PlanShape weeks={shape} units="metric" className={wide ? "" : "[&_ol]:h-24 sm:[&_ol]:h-28"} /></div>
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-soft">Example runner. Your dashboard is built from your own data.</figcaption>
    </figure>
  );
}
