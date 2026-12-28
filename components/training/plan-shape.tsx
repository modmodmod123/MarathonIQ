import { cn } from "@/lib/cn";
import { formatDistance, type Units } from "@/lib/units";
import { PHASE } from "./kind";

export interface ShapeWeek { week: number; km: number; long: number; phase: keyof typeof PHASE; state: "past" | "current" | "future"; locked?: boolean }
/** The whole programme as one bar per week. The solid part is the long run. */
export function PlanShape({ weeks, units, className, caption, max: scale }: { weeks: ShapeWeek[]; units: Units; className?: string; caption?: string; max?: number }) {
  const max = scale ?? Math.max(1, ...weeks.map((w) => w.km));
  const phases = weeks.reduce<{ phase: ShapeWeek["phase"]; n: number }[]>((a, w) => { const l = a.at(-1); if (l?.phase === w.phase) l.n++; else a.push({ phase: w.phase, n: 1 }); return a; }, []);
  return (
    <figure className={className}>
      <ol className="flex h-36 items-end gap-[2px] sm:h-44 sm:gap-1" aria-label="Planned distance by week">
        {weeks.map((w) => (
          <li key={w.week} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end" tabIndex={0} aria-label={`Week ${w.week}, ${PHASE[w.phase].label}: ${formatDistance(w.km, units, 0)}, long run ${formatDistance(w.long, units, 0)}${w.state === "current" ? ", current week" : ""}`}>
            <span className={cn("block w-full rounded-t-[3px]", w.state === "current" ? "bg-lime/45" : "bg-muted/40 group-hover:bg-muted/60")} style={{ height: `${((w.km - w.long) / max) * 100}%` }} />
            <span className={cn("mt-px block w-full", w.state === "current" ? "bg-lime" : w.state === "past" ? "bg-muted" : "bg-soft")} style={{ height: `${(w.long / max) * 100}%` }} />
            <span aria-hidden className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md border bg-elevated px-2.5 py-1.5 text-sm whitespace-nowrap group-hover:block group-focus:block"><b>Week {w.week}</b><br />{formatDistance(w.km, units, 0)}, long {formatDistance(w.long, units, 0)}</span>
          </li>
        ))}
      </ol>
      <div className="mt-2 flex gap-[2px] sm:gap-1" aria-hidden>
        {phases.map((p, n) => <span key={n} className="min-w-0 border-t border-muted pt-1 text-[13px] text-soft" style={{ flex: `${p.n} ${p.n} 0` }}><span className="hidden truncate md:block">{p.n > 1 ? PHASE[p.phase].label : ""}</span></span>)}
      </div>
      {caption && <figcaption className="mt-2 text-sm text-soft">{caption}</figcaption>}
    </figure>
  );
}
