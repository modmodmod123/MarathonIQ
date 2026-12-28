import { CalendarOff, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarMenu } from "@/components/training/calendar-item";
import { KIND, KindIcon, Status, statusOf } from "@/components/training/kind";
import { TargetLine } from "@/components/training/target";
import { Button } from "@/components/ui/button";
import { EmptyState, Figure, Metric } from "@/components/ui/surface";
import { requireOnboarded } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { must } from "@/lib/services/profile";
import { loadActivities, loadPlan, loadWorkouts } from "@/lib/services/training";
import type { StoredWorkout } from "@/lib/training/adapt";
import { addDays, addMonths, DAY_NAMES, firstOfMonth, isDate, mondayOf } from "@/lib/training/dates";
import { isRunActivity } from "@/lib/training/stats";
import { RUN_TYPES } from "@/lib/training/types";
import { formatDistance, localiseText } from "@/lib/units";
import { show } from "@/lib/validation/fields";

export const metadata: Metadata = { title: "Calendar" };
const VIEWS = ["month", "week", "day"] as const;
type View = (typeof VIEWS)[number];

export default async function Page({ searchParams }: PageProps<"/app/calendar">) {
  const runner = await requireOnboarded(), { db, user, units, today, limits } = runner, q = await searchParams;
  const view: View = VIEWS.find((v) => v === q.view) ?? "month", date = typeof q.date === "string" && isDate(q.date) ? q.date : today;
  const first = view === "month" ? firstOfMonth(date) : view === "week" ? mondayOf(date) : date;
  const last = view === "month" ? addDays(addMonths(first, 1), -1) : view === "week" ? addDays(first, 6) : date;
  const gridStart = mondayOf(first), gridEnd = addDays(mondayOf(last), 6);
  const [workouts, activities, plan, consent] = await Promise.all([loadWorkouts(runner, gridStart, gridEnd), loadActivities(runner, gridStart), loadPlan(runner), must(db.from("user_consents").select("granted").eq("user_id", user.id).eq("consent_type", "health_data").maybeSingle())]);
  const byDate = new Map(workouts.map((w) => [w.scheduled_date, w])), inRange = (d: string) => d >= first && d <= last;
  const planned = workouts.filter((w) => inRange(w.scheduled_date) && RUN_TYPES.has(w.workout_type)).reduce((a, w) => a + (w.target_distance ?? 0), 0);
  const runs = activities.filter((a) => isRunActivity(a) && inRange(a.date)), done = runs.reduce((a, r) => a + (r.km ?? 0), 0);
  const step = (n: number) => (view === "month" ? addMonths(first, n) : addDays(date, n * (view === "week" ? 7 : 1)));
  const href = (v: View, d: string) => `/app/calendar?view=${v}&date=${d}`;
  const heading = view === "month" ? formatDate(first, "month") : view === "week" ? `${formatDate(first, "day")} to ${formatDate(last, "day")}` : formatDate(date, "weekday");
  const lockedFrom = limits.visible_plan_weeks != null && plan ? addDays(mondayOf(plan.start_date), limits.visible_plan_weeks * 7) : null;
  const locked = lockedFrom != null && last >= lockedFrom && first <= plan!.end_date && !workouts.some((w) => inRange(w.scheduled_date));
  const days = Array.from({ length: view === "month" ? (Date.parse(gridEnd) - Date.parse(gridStart)) / 864e5 + 1 : view === "week" ? 7 : 1 }, (_, n) => addDays(view === "month" ? gridStart : first, n));
  const extras = (d: string) => activities.filter((a) => a.date === d && !a.workoutId);

  const row = (d: string) => {
    const w = byDate.get(d), other = extras(d);
    return (
      <li key={d} id={d === today ? "today" : undefined} className={cn("grid scroll-mt-24 gap-x-6 py-4 sm:grid-cols-[128px_1fr]", d === today && "-mx-4 bg-surface px-4")}>
        <p className={cn("text-[15px]", d === today ? "font-semibold text-brand" : "text-soft")}>{d === today ? "Today" : formatDate(d, "short")}</p>
        <div className="space-y-3">
          {w && <Row w={w} />}
          {other.map((a) => <p key={a.id} className="flex items-center gap-2 text-[15px]"><Status status="completed" iconOnly />{a.title}<span className="num text-soft">{a.km ? formatDistance(a.km, units) : ""}</span></p>)}
          {!w && !other.length && <p className="text-[15px] text-soft">Nothing planned</p>}
        </div>
      </li>
    );
  };
  function Row({ w }: { w: StoredWorkout }) {
    const status = statusOf(w, today), rest = w.workout_type === "rest", isRun = RUN_TYPES.has(w.workout_type), actual = activities.find((a) => a.workoutId === w.id);
    const editable = plan?.status === "active" && w.completion_status === "planned" && w.workout_type !== "race" && (w as { plan_id?: string }).plan_id === plan.id;
    return (
      <div className="flex items-start gap-3">
        <KindIcon type={w.workout_type} className="mt-0.5" />
        <div className="min-w-0 flex-1">
          {rest ? <p className="text-soft">Rest day</p> : <Link href={`/app/workout/${w.id}`} className="font-semibold underline-offset-4 hover:underline">{w.title}</Link>}
          {!rest && <p className="num mt-0.5 text-[15px] text-soft">{w.target_distance ? `${formatDistance(w.target_distance, units)} planned` : localiseText(w.description, units)}{actual?.km ? `, ${formatDistance(actual.km, units)} run` : ""}</p>}
          {view === "day" && !rest && <><TargetLine w={w} units={units} className="mt-2" /><p className="mt-3 max-w-prose text-soft">{localiseText(w.main_set, units)}</p><Button size="sm" variant="secondary" className="mt-4" asChild><Link href={`/app/workout/${w.id}`}>Open session</Link></Button></>}
        </div>
        {!rest && <Status status={status} className="mt-0.5 max-sm:[&>svg]:size-5" iconOnly />}
        {!rest && <div className="-mt-2.5"><CalendarMenu id={w.id} name={`${w.title}, ${formatDate(w.scheduled_date, "short")}`} units={units} health={Boolean(consent?.granted)} isRun={isRun} isEasy={w.intensity === "easy"} canLog={w.completion_status === "planned" && w.scheduled_date <= today} canEdit={editable} canAdjust={editable && w.scheduled_date >= today} distance={show.distance(w.target_distance, units)} /></div>}
      </div>
    );
  }
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="display text-[clamp(34px,5vw,60px)]">{heading}</h1>
        <div className="flex items-center gap-1 sm:gap-2">
          <nav aria-label="Calendar view" className="flex rounded-md border border-muted p-0.5">{VIEWS.map((v) => <Link key={v} href={href(v, date)} aria-current={v === view ? "page" : undefined} className={cn("grid h-10 place-items-center rounded-sm px-2.5 text-[15px] font-semibold capitalize sm:px-3.5", v === view ? "bg-ink text-bg" : "text-soft hover:text-ink")}>{v}</Link>)}</nav>
          <Button variant="ghost" size="icon" asChild><Link href={href(view, step(-1))} aria-label={`Previous ${view}`}><ChevronLeft /></Link></Button>
          <Button variant="secondary" size="sm" asChild><Link href={href(view, today)}>Today</Link></Button>
          <Button variant="ghost" size="icon" asChild><Link href={href(view, step(1))} aria-label={`Next ${view}`}><ChevronRight /></Link></Button>
        </div>
      </div>
      <dl className="mb-10 flex gap-12 [&_.figure]:text-6xl"><Metric label="Planned" value={formatDistance(planned, units)} /><Metric label="Completed" value={formatDistance(done, units)} /></dl>
      {locked && <EmptyState icon={Lock} className="mb-6" title="These weeks are part of Premium" action={<Button size="sm" asChild><Link href="/app/subscription">See plans</Link></Button>}>Your full plan has been built. The Free plan shows weeks 1 to {limits.visible_plan_weeks}.</EmptyState>}
      {!locked && !workouts.length && !runs.length && <EmptyState icon={CalendarOff} className="mb-6" title="Nothing scheduled here" action={plan ? <Button size="sm" variant="secondary" asChild><Link href={href(view, plan.start_date > last ? plan.start_date : today)}>{plan.start_date > last ? "Go to the first week" : "Go to today"}</Link></Button> : <Button size="sm" asChild><Link href="/app/profile?tab=goal">Set a marathon</Link></Button>}>{plan ? `Your plan runs from ${formatDate(plan.start_date, "medium")} to ${formatDate(plan.end_date, "medium")}.` : "You have no active plan."}</EmptyState>}

      {view === "month" ? (
        <>
          <div className="hidden md:block">
            <div className="grid grid-cols-7 border-b border-muted/60">{DAY_NAMES.map((d) => <p key={d} className="px-2 py-2 text-sm font-semibold text-soft">{d.slice(0, 3)}</p>)}</div>
            <ol className="grid grid-cols-7 [&>li]:border-b">
              {days.map((d) => {
                const w = byDate.get(d), other = extras(d), off = !inRange(d), status = w && statusOf(w, today);
                return (
                  <li key={d} className={cn("relative min-h-32 p-2 transition-colors", w && w.workout_type !== "rest" && "hover:bg-surface", w?.workout_type === "race" && "field-brand")}>
                    <div className="flex items-center justify-between"><time dateTime={d} className={cn("num grid h-6 min-w-6 place-items-center text-sm", d === today ? "bg-brand px-1 font-bold text-on-brand" : off ? "text-muted" : "text-soft")}><span className="sr-only">{formatDate(d, "weekday")}</span><span aria-hidden>{Number(d.slice(8))}</span></time>{w && w.workout_type !== "rest" && !off && <Status status={status!} iconOnly />}</div>
                    {w && w.workout_type !== "rest" && <Link href={`/app/workout/${w.id}`} className={cn("mt-1.5 block after:absolute after:inset-0", off && "text-soft")}><span className="flex items-center gap-1.5 text-sm leading-tight font-semibold"><KindIcon type={w.workout_type} className="size-3.5 max-xl:hidden" />{KIND[w.workout_type].short}</span>{w.target_distance ? <Figure text={formatDistance(w.target_distance, units)} className="mt-2 block text-4xl" /> : null}</Link>}
                    {w?.workout_type === "rest" && <p className="mt-1.5 text-sm text-soft">Rest</p>}
                    {other.map((a) => <p key={a.id} className="num mt-1 text-sm text-soft">+ {a.km ? formatDistance(a.km, units) : a.title}</p>)}
                  </li>
                );
              })}
            </ol>
          </div>
          <ol className="divide-y md:hidden">{days.filter((d) => inRange(d) && (d === today || byDate.has(d) || extras(d).length > 0)).map(row)}</ol>
        </>
      ) : <ol className="divide-y">{days.map(row)}</ol>}
    </>
  );
}
