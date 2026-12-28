import type { ShapeWeek } from "@/components/training/plan-shape";
import { cn } from "@/lib/cn";

const MARATHON = 42.2;
/** Deep purple in the first week, brighter each week, brightest on race day. White numbers stay readable on every step. */
const glow = (n: number, weeks: number) => `color-mix(in oklab, #7C38EE ${Math.round((n / (weeks - 2)) * 100)}%, #34147A)`;
/** An example plan from the engine, drawn as the picture of the page. Every bar is a week of running and the last one is the race. */
export function PlanHero({ weeks }: { weeks: ShapeWeek[] }) {
  const bars = weeks.map((w, n) => ({ week: w.week, km: n === weeks.length - 1 ? MARATHON : Math.round(w.km), race: n === weeks.length - 1 })), max = Math.max(...bars.map((b) => b.km));
  return (
    <figure>
      <ol className="flex h-[clamp(260px,38vw,560px)] items-end gap-[3px] sm:gap-1.5" aria-label="Example plan, distance by week">
        {bars.map((b, n) => (
          <li key={b.week} className={cn("relative min-w-0", b.race ? "flex-[4.4] bg-glow sm:flex-[2.6]" : "flex-1")} style={{ height: `${(b.km / max) * 100}%`, background: b.race ? undefined : glow(n, bars.length) }} aria-label={b.race ? "Race day: 42.2 km" : `Week ${b.week}: ${b.km} km`}>
            <span aria-hidden className={cn("figure absolute inset-x-0 top-2 text-center sm:top-3", b.race ? "text-on-brand text-[clamp(28px,5.4vw,84px)]" : "text-[clamp(13px,2.4vw,36px)] max-sm:hidden")}>{b.km}</span>
          </li>
        ))}
      </ol>
      <figcaption className="wrap-page flex flex-wrap justify-between gap-x-8 gap-y-1 py-4 text-sm text-soft"><span>An example plan from our engine for a first marathon. Each bar is one week, in kilometres.</span><span className="text-brand">The last one is race day.</span></figcaption>
    </figure>
  );
}
